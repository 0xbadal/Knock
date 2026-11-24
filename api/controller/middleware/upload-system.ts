import crypto from 'crypto'
import path, { dirname } from 'path'
import busboy from 'busboy'
import sharp from 'sharp'
import { Request } from 'express';
import { Readable, Transform } from 'stream';
import { PassThrough } from 'stream';
import { pipeline } from 'stream/promises';
import { Queue } from 'bullmq'
import fs, { createWriteStream, mkdirSync } from 'fs'
import fsp from 'fs/promises'
import type { ParsedFile, ParsedForm } from './upload-S3';

/**
 * @dev It's a separate redis instance (or managed service) for the video pipeline. It has nothing to do with mqtt.
 * Used for Job state (pending → active → done), retry counts, progress.
 * Without it video uploads still work, but won't get transcoded.
 */

const videoQueue = new Queue('video-processing', {
    connection: { host: new URL(process.env.REDIS_URL ?? "").hostname, port: parseInt(new URL(process.env.REDIS_URL ?? "").port) || 6379 },
});

/**
 * Parses the multipart request and writes every file to local disk.
 *
 * IMPORTANT: like uploadSteam, this never touches `res`. The route owns the
 * response; the uploader only returns metadata.
 *
 * @param req Request param
 * @param uploadDir Directory name where files need to be saved on disk.
 * @returns fields + the list of files that were fully written.
 */
export async function uploadDiskSteam(req: Request, uploadDir: string): Promise<ParsedForm> {
    return new Promise((resolve, reject) => {

        const bb = busboy({
            headers: req.headers,
            limits: {
                fileSize: 100 * 1024 * 1024, // hard ceiling, per-type guard below is stricter
                files: 10, // file count limit
            },
        });

        const fields: Record<string, string> = {};
        const files: ParsedFile[] = [];
        const pending: Promise<void>[] = [];
        let settled = false;

        const fail = (err: unknown) => {
            if (settled) return;
            settled = true;
            reject(err instanceof Error ? err : new Error(String(err)));
        };

        bb.on('field', (name: string, value: string) => {
            fields[name] = value;
        });

        bb.on('file', (fieldname: string, file: any, info: any) => {
            const filename: string = info.filename ?? 'unnamed';
            const mimeType: string = info.mimeType || 'application/octet-stream';

            // Determine per-type limit
            let maxBytes: number;
            if (mimeType.startsWith("image/")) {
                maxBytes = 10 * 1024 * 1024;   // 10MB
            } else if (mimeType.startsWith("video/")) {
                maxBytes = 500 * 1024 * 1024;  // 500MB
            } else {
                maxBytes = 100 * 1024 * 1024;  // 100MB
            }

            // Transform that enforces the per-type limit and counts real bytes
            let bytesRead = 0;
            const sizeGuard = new Transform({
                transform(chunk, _enc, callback) {
                    bytesRead += chunk.length;
                    if (bytesRead > maxBytes) {
                        this.destroy(new Error(`File exceeds ${maxBytes / 1024 / 1024}MB limit`));
                        return;
                    }
                    callback(null, chunk);
                },
            });

            const guarded = file.pipe(sizeGuard);

            const work = (async () => {
                if (mimeType.startsWith('image/')) {
                    // --- image pipeline ---
                    const transformer = sharp()
                        .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
                        .jpeg({ quality: 80 });

                    const thumbnailTransformer = sharp()
                        .resize(200, 200, { fit: 'cover' })
                        .jpeg({ quality: 70 });

                    // Fork the stream
                    const mainStream = new PassThrough();
                    const thumbStream = new PassThrough();

                    // If the size guard explodes, abort both forks too.
                    guarded.on('error', (err: Error) => {
                        mainStream.destroy(err);
                        thumbStream.destroy(err);
                    });

                    guarded.pipe(mainStream);
                    guarded.pipe(thumbStream);

                    const mainKey = path.join(uploadDir, 'images', `${Date.now()}-main.jpg`);
                    const thumbKey = path.join(uploadDir, 'images', 'thumbs', `${Date.now()}-main.jpg`);

                    await Promise.all([
                        uploadToLocal(mainStream.pipe(transformer), mainKey),
                        uploadToLocal(thumbStream.pipe(thumbnailTransformer), thumbKey),
                    ]);

                    files.push({
                        fieldname,
                        filename,
                        mimeType,
                        size: bytesRead,
                        path: mainKey,
                    });
                } else if (mimeType.startsWith('video/')) {
                    // --- video pipeline ---
                    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(filename)}`;
                    // organize by date e.g. videos/2026-01/video.mp4
                    const savePath = path.join(uploadDir, 'videos', `${new Date().toISOString().slice(0, 7)}, ${uniqueName}`);

                    ensureDirExists(savePath);
                    await pipeline(guarded, createWriteStream(savePath));

                    // Queue for processing
                    await videoQueue.add('transcode', {
                        sourceKey: savePath,
                        filename,
                    });

                    files.push({
                        fieldname,
                        filename,
                        mimeType,
                        size: bytesRead,
                        path: savePath,
                    });
                } else {
                    // --- generic file pipeline ---
                    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(filename)}`;
                    const savePath = path.join(uploadDir, 'files', `${uniqueName}`);

                    ensureDirExists(savePath);
                    await pipeline(guarded, createWriteStream(savePath));

                    files.push({
                        fieldname,
                        filename,
                        mimeType,
                        size: bytesRead,
                        path: savePath,
                    });
                }
            })();

            pending.push(work);
            work.catch(fail);
        });

        // Resolve only after every file has been fully written to disk.
        bb.on('close', () => {
            Promise.all(pending)
                .then(() => {
                    if (settled) return;
                    settled = true;
                    resolve({ fields, files });
                })
                .catch(fail);
        });

        bb.on('error', fail);

        req.on('aborted', () => fail(new Error('Request aborted during upload')));

        req.pipe(bb);
    });
}

async function ensureDirExists(dirPath: string) {
    try {
        await fsp.access(dirPath);
    } catch (err: unknown) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
            await fsp.mkdir(path.dirname(dirPath), { recursive: true });
            console.log('Directory created.');
        } else {
            throw err;
        }
    }
}

async function uploadToLocal(stream: Readable, key: string) {
    const filePath = `./local-s3/${key}`;
    ensureDirExists(filePath);
    const writeStream = createWriteStream(filePath);
    await new Promise<void>((resolve, reject) => {
        stream.pipe(writeStream);
        writeStream.on("finish", resolve);
        writeStream.on("error", reject);
        stream.on("error", reject);
    });
}
