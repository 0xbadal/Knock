import sharp from "sharp";
import { Router } from "express";
import { Request, Response, NextFunction } from 'express';
import db from "../utils/rooms";
import { prisma } from "@/api/lib/prisma";
import { createReadStream } from "node:fs";
import { stat as fsStat } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { authUserId } from "../middleware/auth";

const historyRouter = Router();

// Mirrors UPLOAD_ROOT in upload-system.ts. Media rows store paths relative to
// this directory (e.g. `videos/2026-12/<id>.mp4`), so they must be resolved
// against it before streaming from disk.
const UPLOAD_ROOT = path.resolve('./local-s3/uploads');

function resolveUploadPath(relativePath: string): string | null {
    const resolved = path.resolve(UPLOAD_ROOT, relativePath);
    if (resolved !== UPLOAD_ROOT && !resolved.startsWith(`${UPLOAD_ROOT}${path.sep}`)) {
        return null;
    }
    return resolved;
}

const EXTENSION_TYPES: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".gif": "image/gif",
    ".webp": "image/webp",
    ".avif": "image/avif",
    ".mp4": "video/mp4",
    ".webm": "video/webm",
    ".mov": "video/quicktime",
    ".m4v": "video/x-m4v",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".ogg": "audio/ogg",
    ".wav": "audio/wav",
    ".weba": "audio/webm",
    ".opus": "audio/opus",
    ".pdf": "application/pdf",
};

function contentTypeFor(filePath: string, fallback: string): string {
    const ext = path.extname(filePath).toLowerCase();
    // Images are re-encoded to JPEG by the upload pipeline even when the
    // original file (and DB `fileType`) was webp/png, so the extension is the
    // source of truth. Other types keep the client-declared MIME, which also
    // disambiguates audio/webm from video/webm.
    if (ext === ".jpg" || ext === ".jpeg" || ext === ".png" || ext === ".gif"
        || ext === ".webp" || ext === ".avif") {
        return EXTENSION_TYPES[ext];
    }
    return fallback || EXTENSION_TYPES[ext] || "application/octet-stream";
}

type ByteRange = { start: number; end: number };

function parseByteRange(header: string | undefined, size: number): ByteRange | "invalid" | null {
    if (!header) return null;
    const trimmed = header.trim();
    if (!trimmed.startsWith("bytes=")) return null;

    // Single range only; a multi-range request falls back to the full file.
    const spec = trimmed.slice("bytes=".length).split(",")[0]?.trim() ?? "";
    const parts = spec.split("-");
    if (parts.length !== 2) return null;
    const [startPart, endPart] = parts;
    if (startPart === "" && endPart === "") return null;
    if (size <= 0) return "invalid";

    if (startPart === "") {
        const suffix = Number(endPart);
        if (!Number.isSafeInteger(suffix) || suffix <= 0) return "invalid";
        return { start: Math.max(0, size - suffix), end: size - 1 };
    }

    const start = Number(startPart);
    if (!Number.isSafeInteger(start) || start < 0 || start >= size) return "invalid";
    const end = endPart === "" ? size - 1 : Number(endPart);
    if (!Number.isSafeInteger(end) || end < start) return "invalid";
    return { start, end: Math.min(end, size - 1) };
}

/**
 * @info send the metadata of file and messages in chronologically (oldest to newest) to desplay it on message card in clint side.
 */
historyRouter.get("/api/users/:conversationId/history",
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
                        thumbnail: true,
                        caption: true, width: true, height: true, filePath: true,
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

            // Older image rows predate the dimensions columns. Read only their
            // headers so the first render can reserve the right space.
            await Promise.all(media.map(async file => {
                if (file.width || !file.fileType.startsWith("image/")) return;
                const source = resolveUploadPath(file.filePath);
                if (!source) return;
                const info = await sharp(source).metadata().catch(() => null);
                if (info) {
                    file.width = info.width;
                    file.height = info.height;
                }
            }));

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
                        caption: file.caption, width: file.width, height: file.height,
                        size: file.fileSize,
                        type: file.fileType,

                        // Never expose the physical filePath.
                        downloadUrl: `/api/media/${file.id}/content`,
                        thumbUrl: file.thumbnail
                            ? `/api/media/${file.id}/content?thumb=1`
                            : file.fileType.startsWith("image/")
                                ? `/api/media/${file.id}/content`
                                : "",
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
 * @info Streams a media file (or its thumbnail with `?thumb=1`), including
 * HTTP Range support so browsers can stream/seek video and audio.
 */
const serveMediaContent = async (req: Request, res: Response, next: NextFunction) => {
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

        const wantThumb = req.query.thumb === '1' || req.query.thumb === 'true';
        if (wantThumb && !media.thumbnail) {
            return res.sendStatus(404);
        }

        const relativePath = wantThumb ? media.thumbnail : media.filePath;
        const filePath = resolveUploadPath(relativePath);
        if (!filePath) return res.sendStatus(404);

        let stats;
        try {
            stats = await fsStat(filePath);
        } catch {
            return res.sendStatus(404);
        }
        if (!stats.isFile()) return res.sendStatus(404);

        // Older uploads kept the source suffix even though Sharp wrote JPEG.
        const legacyImage = !wantThumb && media.fileType.startsWith("image/") && !/\.jpe?g$/i.test(filePath);
        const jpeg = legacyImage && await sharp(filePath).metadata().then(m => m.format === "jpeg", () => false);
        const contentType = wantThumb || jpeg
            ? "image/jpeg"
            : contentTypeFor(filePath, media.fileType || "application/octet-stream");
        const range = parseByteRange(req.headers.range, stats.size);

        if (range === "invalid") {
            res.status(416);
            res.setHeader("Content-Range", `bytes */${stats.size}`);
            res.setHeader("Accept-Ranges", "bytes");
            return res.end();
        }

        const start = range ? range.start : 0;
        const end = range ? range.end : Math.max(0, stats.size - 1);
        const length = stats.size === 0 ? 0 : end - start + 1;
        const inline = contentType.startsWith("image/")
            || contentType.startsWith("video/")
            || contentType.startsWith("audio/");

        res.status(range ? 206 : 200);
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Length", String(length));
        res.setHeader("Accept-Ranges", "bytes");
        if (range) {
            res.setHeader("Content-Range", `bytes ${start}-${end}/${stats.size}`);
        }
        res.setHeader(
            "Content-Disposition",
            `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(media.fileName)}`
        );
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Cache-Control", "private, no-store, no-transform");

        if (req.method === "HEAD" || stats.size === 0) {
            return res.end();
        }

        // Create a readable file stream for the requested slice.
        const fileStream = createReadStream(
            filePath,
            range ? { start: range.start, end: range.end } : undefined,
        );

        // Stream file to HTTP response.
        await pipeline(fileStream, res);

    } catch (error: any) {
        if (res.headersSent) {
            res.destroy(error);
            return;
        }

        next(error);
    }
};

historyRouter.get("/api/media/:mediaId/content", serveMediaContent);
historyRouter.head("/api/media/:mediaId/content", serveMediaContent);

export { historyRouter }
