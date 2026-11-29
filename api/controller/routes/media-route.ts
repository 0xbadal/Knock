import { requireAuth } from "@/api/controller/middleware/auth";
import { Router, type Request } from "express";
import { uploadSteam } from "../file-upload/upload-S3";
import { uploadDiskSteam } from "../file-upload/upload-system";
import { getMediaFileFromDatabase, getUserRoomId, uploadFileInDatabase } from "@/api/db/fileUpload";
import { broadcast } from '../utils/ws';
import { v4 as uuidv4 } from 'uuid';
import { ParsedForm } from "../file-upload/interfaces";
import db from "../utils/rooms";
import path from 'path'
import fs from 'fs'

const mediaRouter = Router();

// Set by requireAuth in api/lib/auth.ts
function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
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

        // One database row per uploaded file, using the real metadata from the
        // upload pipeline instead of the client's first-file fields.
        const meidaRows = await Promise.all(files.map((file) =>
            uploadFileInDatabase(
                fromUserId,
                toUserId,
                roomId,
                file.filename,
                file.path,
                file.size,
                file.captionText,
                file.mimeType,
            )
        ));

        // Broadcast the uploaded files to the receiver via websocket
        broadcast(req.app.locals.wss,
            {
                type: 'media_uploaded',
                id: uuidv4(), // message id
                from: fromUserId,
                files: meidaRows.map(row => ({
                    mediaId: row.id, // media id, this is what the client will use to fetch the file
                    mimeType: row.fileType,
                    size: row.fileSize,
                    fileName: row.fileName,
                    fileCaption: row.fileCaption,
                })),
                success: true,
            });

        return res.json({ success: true, count: files.length });
    } catch (err) {
        console.error(`File transfer failed, ${err}`);
        if (!res.headersSent) {
            return res.status(500).json({ success: false, count: 0 });
        }
    }
});

mediaRouter.get('/api/users/retriveMedia/:id', requireAuth, async (req, res) => {
    const fromUserId = authUserId(req);
    const { id } = req.params;
    const fileId = id as string;

    try {
        if (!fromUserId || fileId) {
            return res.status(401).json({ success: false, count: 0 });
        }

        // Look up the file row by id (your DB table)
        const file = await getMediaFileFromDatabase(fileId, fromUserId);
        if (!file) return res.status(404).json({ error: 'Not found' });

        // Check the requester is in the same room as the file
        if (!(await db.isUserInRoom(file.roomId, fromUserId))) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        // Check whether user roomId and stored roomId are same
        const roomId = await getUserRoomId(fromUserId);
        if (!roomId && file.roomId !== roomId) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        // Resolve to absolute path on disk
        const absolutePath = path.resolve('./local-s3/uploads', file.filePath);

        // Security: make sure the resolved path is still under the uploads root
        if (!absolutePath.startsWith(path.resolve('./local-s3/uploads'))) {
            return res.status(403).json({ error: 'Forbidden' });
        }

        if (file.fileSize < 10 * 1024 * 1024) {
            res.sendFile(file.filePath, (err) => {
                console.error('Error sending file:', err);
                res.status(500).send('Error downloading file.');
            });
        } else {
            const stat = fs.statSync(file.filePath);

            // Set necessary headers for the client
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Length', stat.size);
            // This tells the browser to download the file instead of displaying it
            res.setHeader('Content-Disposition', 'attachment; filename="large-document.pdf"');

            // Create a read stream and pipe it to the response stream
            const readStream = fs.createReadStream(file.filePath);

            // Handle errors on the stream
            readStream.on('error', (err) => {
                console.error('File stream error:', err);
                res.status(500).end();
            });

            readStream.pipe(res);
        }

    } catch (err) {
        console.error(`media transfer failed, ${err}`);
        return res.json({ success: false, url: "" });
    }
});

export { mediaRouter }
