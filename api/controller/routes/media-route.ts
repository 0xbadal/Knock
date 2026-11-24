import { requireAuth } from "@/api/controller/middleware/auth";
import { Router, type Request } from "express";
import { uploadSteam, type ParsedForm } from "../middleware/upload-S3";
import { uploadDiskSteam } from "../middleware/upload-system";
import { uploadFileInDatabase } from "@/api/db/fileUpload";
import { broadcast } from '../utils/ws';
import db from "../utils/rooms";
import path from 'path'
import { success } from "zod";

const mediaRouter = Router();

// Set by requireAuth in api/lib/auth.ts
function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
}

mediaRouter.post('/api/users/uploadFile', requireAuth, async (req, res) => {
    const userId = authUserId(req);
    if (!userId) {
        return res.status(401).json({ success: false, count: 0 });
    }

    try {
        const uploadDir = path.join(__dirname, process.env.BASE_PATH || 'temp/uploads');
        const service = process.env.UPLOAD_FILE_SERVICE;

        // The uploaders only parse + store files. They never write to `res`,
        // so this handler is the single owner of the HTTP response.
        let parsed: ParsedForm;
        if (service === "DISK") {
            parsed = await uploadDiskSteam(req, uploadDir);
        } else if (service === "S3") {
            parsed = await uploadSteam(req, uploadDir);
        } else {
            throw new Error(`UPLOAD_FILE_SERVICE must be "DISK" or "S3" (got ${service ?? "undefined"})`);
        }

        const { fields, files } = parsed;

        const toUserId = fields.toUserId;
        if (!toUserId) throw new Error("Missing toUserId field");

        const roomId = db.getDirectRoomId(userId, toUserId);

        // One database row per uploaded file, using the real metadata from the
        // upload pipeline instead of the client's first-file fields.
        await Promise.all(files.map((file) =>
            uploadFileInDatabase(
                userId,
                toUserId,
                roomId,
                file.filename,
                file.path,
                file.size,
                file.mimeType
            )
        ));

        // Broadcast the uploaded files to the receiver via websocket
        const filePaths = files.map((file) => file.path);
        if (!filePaths) throw new Error("Empty filePaths field");

        broadcast(req.app.locals.wss,
            roomId,
            {
                type: 'media_uploaded',
                toUserId,
                filePath: filePaths[0],
                files: filePaths,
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

export { mediaRouter }
