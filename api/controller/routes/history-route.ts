import { Router } from "express";
import { requireAuth } from "../middleware/auth";
import { Request, Response, NextFunction } from 'express';
import db from "../utils/rooms";
import { prisma } from "@/api/lib/prisma";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";

const historyRouter = Router();

function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
}

/**
 * @info send the metadata of file and messages in chronologically (oldest to newest) to desplay it on message card in clint side.
 */
historyRouter.get("/api/users/:conversationId/history", requireAuth,
    async (req: Request, res: Response, next: NextFunction) => {

        try {
            const userId = authUserId(req);
            if (!userId || typeof userId !== "string") return res.status(400).json({ error: "Invalid request" });

            // Express 5 types a named param as `string | string[]`.
            const toUserId = paramValue(req.params.conversationId);
            if (!toUserId) return res.status(400).json({ error: "Invalid conversation" });

            // Validate pagination parameters
            const requestedLimit = Number(req.query.limit ?? 50);

            if (!Number.isInteger(requestedLimit) || requestedLimit < 1) {
                return res.status(400).json({
                    error: "Invalid limit"
                });
            }

            const limit = Math.min(requestedLimit, 100);

            let beforeSeq;

            if (req.query.beforeSeq !== undefined) {
                beforeSeq = Number(req.query.beforeSeq);

                if (!Number.isSafeInteger(beforeSeq) || beforeSeq < 1) {
                    return res.status(400).json({
                        error: "Invalid beforeSeq"
                    });
                }
            }

            // `conversationId` is the other user's id for a DM, or a room id
            // when the caller already has one (group conversations). The
            // requester's own `User.room` is not the conversation room.
            const roomId =
                toUserId.startsWith('dm:') || toUserId.startsWith('grp_') || toUserId.startsWith('group:')
                    ? toUserId
                    : db.getDirectRoomId(userId, toUserId);

            // Membership is the authorization. A RoomMember row only exists
            // for groups, so requiring one here would 403 every DM.
            if (!(await db.isUserInRoom(roomId, userId))) {
                return res.status(403).json({ error: "Not a member" });
            }

            // One-sided "clear chat": rows at or below the caller's cursor stay
            // hidden from them but remain in the room for the other user.
            const cleared = await prisma.chatClear.findUnique({
                where: { userId_roomId: { userId, roomId } },
                select: { clearedUpToSeq: true },
            });
            const clearedUpToSeq = cleared?.clearedUpToSeq ?? 0;

            // Build the sequence filter (clear cursor + pagination cursor).
            const seqFilter: { gt?: number; lt?: number } = {};
            if (clearedUpToSeq > 0) seqFilter.gt = clearedUpToSeq;
            if (beforeSeq !== undefined) seqFilter.lt = beforeSeq;
            const cursorFilter = Object.keys(seqFilter).length > 0
                ? { seq: seqFilter }
                : {};

            // Hide the sender's avatar for anyone who blocked the requester.
            const blockedMe = await db.getUsersBlocking(userId);
            const senderView = <T extends { id: string; username: string; avatar: string | null } | null | undefined>(sender: T) =>
                sender ? { ...sender, avatar: blockedMe.has(sender.id) ? null : sender.avatar } : sender;

            // Fetch both types of records.
            const [messages, media] = await Promise.all([
                await prisma.message.findMany({
                    where: {
                        roomId,
                        ...cursorFilter
                    },

                    orderBy: {
                        seq: "desc"
                    },

                    take: limit + 1,

                    select: {
                        id: true,
                        text: true,
                        seq: true,
                        createdAt: true,

                        user: {
                            select: {
                                id: true,
                                username: true,
                                avatar: true
                            }
                        }
                    }
                }),

                await prisma.media.findMany({
                    where: {
                        roomId,
                        ...cursorFilter
                    },

                    orderBy: {
                        seq: "desc"
                    },

                    take: limit + 1,

                    select: {
                        id: true,
                        seq: true,
                        fileName: true,
                        fileSize: true,
                        fileType: true,
                        createdAt: true,

                        sender: {
                            select: {
                                id: true,
                                username: true,
                                avatar: true
                            }
                        }
                    }
                }),
            ]);

            // Convert both tables into one timeline.
            const events = [
                ...messages.map(message => ({
                    id: message.id,
                    seq: message.seq,
                    type: "message",
                    text: message.text,
                    createdAt: message.createdAt,
                    sender: senderView(message.user)
                })),

                ...media.map(file => ({
                    id: file.id,
                    seq: file.seq,
                    type: "media",
                    createdAt: file.createdAt,
                    sender: senderView(file.sender),

                    file: {
                        name: file.fileName,
                        size: file.fileSize,
                        type: file.fileType,

                        // Never expose the physical filePath.
                        downloadUrl: `/api/media/${file.id}/content`
                    }
                }))
            ];

            // Sort all events together, descending order (newest first).
            events.sort((a, b) => b.seq - a.seq);

            // Determine whether older records exist.
            const hasMore = events.length > limit;

            // Keep only the requested number.
            const page = events
                .slice(0, limit)
                .reverse();

            // The first item is the oldest in this page.
            const nextCursor = hasMore && page.length
                ? page[0].seq
                : null;

            // Return chronological data.
            return res.json({
                items: page,

                pageInfo: {
                    hasMore,
                    nextCursor
                }
            });

        } catch (error) {
            next(error);
        }
    }
);

function paramValue(value: string | string[] | undefined): string | undefined {
    return Array.isArray(value) ? value[0] : value;
}

/**
 * @info send the media data in chunks via pipline.
 */
historyRouter.get("/api/media/:mediaId/content", requireAuth,
    async (req, res, next) => {
        try {
            const userId = authUserId(req);
            const mediaId = paramValue(req.params.mediaId);

            if (!userId || !mediaId) {
                return res.status(401).json({ success: false, error: 'Unauthorized' });
            }

            // Get file information from database.
            const media = await prisma.media.findUnique({
                where: {
                    id: mediaId
                }
            });

            if (!media) {
                return res.sendStatus(404);
            }



            // The requester must still belong to the room the file was sent in.
            if (!(await db.isUserInRoom(media.roomId, userId))) {
                return res.status(404).json({ error: 'Forbidden' });
            }

            // A one-sided clear/delete hides older media for this user, even
            // if the media id is requested directly.
            if (media.seq <= await db.getClearedUpToSeq(userId, media.roomId)) {
                return res.sendStatus(404);
            }

            // Set response headers.
            res.setHeader(
                "Content-Type",
                media.fileType || "application/octet-stream"
            );

            res.setHeader(
                "Content-Length",
                String(media.fileSize)
            );

            res.setHeader(
                "Content-Disposition",
                `attachment; filename*=UTF-8''${encodeURIComponent(media.fileName)}`
            );

            res.setHeader(
                "X-Content-Type-Options",
                "nosniff"
            );

            res.setHeader(
                "Cache-Control",
                "private, no-store"
            );

            // Create a readable file stream.
            const fileStream = createReadStream(media.filePath);

            // Stream file to HTTP response.
            await pipeline(fileStream, res);

        } catch (error: any) {
            if (res.headersSent) {
                res.destroy(error);
                return;
            }

            next(error);
        }
    }
);

export { historyRouter }
