import { requireAuth } from "@/api/controller/middleware/auth";
import { Router, type Request } from "express";
import { uploadSteam } from "../file-upload/upload-S3";
import { uploadDiskSteam } from "../file-upload/upload-system";
import { getMediaFileFromDatabase, getMediaMetadataFromDatabase, uploadFileInDatabase } from "@/api/db/fileUpload";
import { broadcast } from '../utils/ws';
import { isUserJoinedRoom, sendToUser } from '../../webSockets/context';
import { v4 as uuidv4 } from 'uuid';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { ParsedForm } from "../file-upload/interfaces";
import db from "../utils/rooms";

const mediaRouter = Router();

// Set by requireAuth in api/controller/middleware/auth.ts
function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
}

// Express 5 types route params as `string | string[]`; a named param is always
// a single string at runtime, so collapse arrays to their first value.
function paramValue(value: string | string[] | undefined): string | undefined {
    return Array.isArray(value) ? value[0] : value;
}

/**
 * Absolute, cookie-authenticated URL for a file stored under
 * `./local-s3/uploads`. The static route in server.ts is guarded by
 * `requireAuth`, so the browser sends the session cookie along with <img>,
 * <video> and <audio> requests.
 */
function uploadUrl(relativePath: string): string {
    const base = (process.env.EXPRESS_URL ?? "").replace(/\/+$/, "");
    const encoded = relativePath
        .split("/")
        .filter(Boolean)
        .map(encodeURIComponent)
        .join("/");
    return `${base}/local-s3/uploads/${encoded}`;
}

/** Group a mime type into the tabs used by the media viewer. */
function categorize(mimeType: string): "media" | "docs" {
    return mimeType.startsWith("image/")
        || mimeType.startsWith("video/")
        || mimeType.startsWith("audio/")
        ? "media"
        : "docs";
}

type MediaRow = {
    id: string;
    fileName: string;
    fileType: string;
    filePath: string;
    thumbnail: string | null;
    fileSize: number;
    createdAt: Date;
};

/**
 * Shape sent to the client. `fileUrl` is the real file and `thumbUrl` is the
 * generated thumbnail (falling back to the file itself when there is none).
 */
function toMediaMetadata(row: MediaRow) {
    // Images can fall back to the main file; video/audio need a real thumbnail
    // (an <img> cannot render a media file), so they get an empty string.
    const thumbUrl = row.thumbnail
        ? uploadUrl(row.thumbnail)
        : row.fileType.startsWith("image/")
            ? uploadUrl(row.filePath)
            : "";

    return {
        mediaId: row.id,
        mediaType: categorize(row.fileType),
        mimeType: row.fileType,
        name: row.fileName,
        size: row.fileSize,
        fileUrl: uploadUrl(row.filePath),
        thumbUrl,
        createdAt: row.createdAt.toISOString(),
    };
}

mediaRouter.post('/api/users/uploadFile', requireAuth, async (req, res) => {
    const fromUserId = authUserId(req);
    if (!fromUserId) {
        return res.status(401).json({ success: false, count: 0 });
    }

    try {
        const service = process.env.UPLOAD_FILE_SERVICE;

        // The uploaders only parse + store files. They never write to `res`,
        // so this handler is the single owner of the HTTP response.
        let parsed: ParsedForm;
        if (service === "DISK") {
            parsed = await uploadDiskSteam(req);
        } else if (service === "S3") {
            parsed = await uploadSteam(req);
        } else {
            throw new Error(`UPLOAD_FILE_SERVICE must be "DISK" or "S3" (got ${service ?? "undefined"})`);
        }

        const { fields, files } = parsed;

        const toUserId = fields.toUserId;
        if (!toUserId) throw new Error("Missing toUserId field");

        const roomId = db.getDirectRoomId(fromUserId, toUserId);
        if (!(await db.isUserInRoom(roomId, fromUserId))) {
            return res.status(401).json({ success: false, count: files.length });
        }

        // Same block rule as the WebSocket message path. Check before any DB
        // write, read update, restore event, broadcast or inbox notification.
        // The response is deliberately identical to a successful upload so
        // the blocked sender gets no error/notice; nothing is persisted.
        if (await db.hasBlockBetween(fromUserId, toUserId)) {
            if (service === "DISK") {
                // The multipart parser writes files before all fields are
                // available; remove those discarded bytes best-effort.
                await Promise.all(files.flatMap((file) =>
                    [file.filePath, file.thumbPath]
                        .filter(Boolean)
                        .map(async (relativePath) => {
                            try {
                                await fsp.unlink(path.resolve('./local-s3/uploads', relativePath));
                            } catch {
                                /* already gone / not a disk path */
                            }
                        }),
                ));
            }
            return res.status(200).json({ success: true, count: files.length });
        }

        // One database row per uploaded file, using the real metadata from the
        // upload pipeline instead of the client's first-file fields. Each row
        // already committed its own seq, so the frame just carries the newest
        // one: the client stores it as its `lastSeq` cursor, and a lower value
        // would make a reconnect re-fetch these files.
        const mediaRows = await Promise.all(files.map((file) =>
            uploadFileInDatabase(
                fromUserId,
                toUserId,
                roomId,
                file.filename,
                file.filePath,
                file.size,
                file.thumbPath,
                file.mimeType,
            )
        ));

        const seq = mediaRows.reduce((max, row) => Math.max(max, row.seq), 0)

        // Mirror the WebSocket message path: if the recipient deleted this
        // chat, their new incoming media re-opens it as a fresh conversation.
        try {
            const restored = await db.ensureContactForRecipient(toUserId, fromUserId, roomId)
            if (restored) {
                sendToUser(toUserId, {
                    type: 'contacts_changed',
                    roomId,
                    peerId: fromUserId,
                })
            }
        } catch (err) {
            console.error('Failed to restore media recipient contact:', err)
        }

        // Mark the sender read (they are in the conversation). The recipient is
        // only auto-read when their socket is already sitting in this room.
        await db.markRoomRead(roomId, fromUserId, seq).catch((err) => {
            console.error('Failed to mark media sender read:', err)
        })
        if (await isUserJoinedRoom(toUserId, roomId)) {
            await db.markRoomRead(roomId, toUserId, seq).catch((err) => {
                console.error('Failed to mark media recipient read:', err)
            })
        }

        const timestamp = Date.now()
        // Broadcast the uploaded files to the receiver via websocket. Scoped to
        // the DM room so other users never see this conversation's metadata.
        broadcast({
            type: 'media_uploaded',
            id: uuidv4(), // message id
            seq: seq,
            from: fromUserId,
            files: mediaRows.map((row) => ({
                ...toMediaMetadata(row),
                mediaId: row.id, // media id the client uses to fetch the file
                fileName: row.fileName,
            })),
            timestamp,
            success: true,
        }, roomId);

        // Refresh both sidebars even when their sockets are not in this room.
        const inboxEvent = {
            type: 'inbox_updated',
            roomId,
            peerId: fromUserId,
            from: fromUserId,
            seq,
            timestamp,
        };
        sendToUser(fromUserId, inboxEvent);
        sendToUser(toUserId, inboxEvent);

        return res.json({ success: true, count: files.length });
    } catch (err) {
        console.error(`File transfer failed, ${err}`);
        if (!res.headersSent) {
            return res.status(500).json({ success: false, count: 0 });
        }
    }
});

/**
 * Metadata for one media file. The client calls this when the user clicks a
 * thumbnail, then feeds `fileUrl` into an <img>, <video> or <audio> element.
 */
mediaRouter.get('/api/users/retriveMedia/:id', requireAuth, async (req, res) => {
    const userId = authUserId(req);
    const fileId = paramValue(req.params.id);

    try {
        if (!userId || !fileId) {
            return res.status(401).json({ success: false, error: 'Unauthorized' });
        }

        // Look up the file row by id, allowing both sender and recipient.
        const file = await getMediaFileFromDatabase(fileId, userId);
        if (!file) return res.status(404).json({ success: false, error: 'Not found' });

        // The requester must still belong to the room the file was sent in.
        if (!(await db.isUserInRoom(file.roomId, userId))) {
            return res.status(403).json({ success: false, error: 'Forbidden' });
        }

        // A one-sided clear/delete hides the media row for this user as well;
        // opening it by direct id must not bypass the clear cursor.
        const clearedUpToSeq = await db.getClearedUpToSeq(userId, file.roomId);
        if (file.seq <= clearedUpToSeq) {
            return res.status(404).json({ success: false, error: 'Not found' });
        }

        return res.status(200).json({ success: true, ...toMediaMetadata(file) });
    } catch (err) {
        console.error(`media retrieval failed, ${err}`);
        return res.status(500).json({ success: false, error: 'Could not load media' });
    }
});

/**
 * Thumbnails and metadata for every media file exchanged with a contact.
 * Used by the "Media, links, and docs" viewer.
 */
mediaRouter.get('/api/users/contactMedia/:userId', requireAuth, async (req, res) => {
    const requesterId = authUserId(req);
    const contactId = paramValue(req.params.userId);

    try {
        if (!requesterId || !contactId) {
            return res.status(401).json({ success: false, error: 'Unauthorized' });
        }

        // Both users must share the direct room before we reveal anything.
        const roomId = db.getDirectRoomId(requesterId, contactId);
        if (!(await db.isUserInRoom(roomId, requesterId))) {
            return res.status(403).json({ success: false, error: 'Forbidden' });
        }

        // "Clear chat" is one-sided: media at or below the requester's clear
        // cursor is hidden from their media drawer but stays for the other side.
        const clearedUpToSeq = await db.getClearedUpToSeq(requesterId, roomId);
        const rows = await getMediaMetadataFromDatabase(requesterId, contactId, clearedUpToSeq);

        return res.status(200).json({
            success: true,
            files: rows.map(toMediaMetadata),
        });
    } catch (err) {
        console.error(`media metadata lookup failed, ${err}`);
        return res.status(500).json({ success: false, error: 'Could not load media' });
    }
});

export { mediaRouter }
