import crypto from 'crypto'
import path from 'path'
import busboy from 'busboy'
import sharp from 'sharp'
import { Request } from 'express';
import { Readable } from 'stream';
import { PassThrough } from 'stream';
import { Queue } from 'bullmq'
import { Upload } from "@aws-sdk/lib-storage";
import { getS3Client } from '../utils/s3';
import { checkFile, sanitizeFilename } from '../middleware/validate-upload';
import { ParsedFile } from './interfaces';

/**
 * @dev It's a separate redis instance (or managed service) for the video pipeline. It has nothing to do with mqtt.
 * Used for Job state (pending → active → done), retry counts, progress.
 * Without it video uploads still work, but won't get transcoded.
 */

const videoQueue = new Queue('video-processing', {
    connection: { host: new URL(process.env.REDIS_URL ?? "").hostname, port: parseInt(new URL(process.env.REDIS_URL ?? "").port) || 6379 },
});

/**
 * Parses the multipart request and uploads every file to S3.
 *
 * IMPORTANT: this function never touches `res`. It only returns the parsed
 * form, so the route stays the single owner of the HTTP response. Writing to
 * `res` here and then responding again in the route is what caused
 * ERR_HTTP_HEADERS_SENT.
 *
 * @param req Request param
 * @param uploadDir Prefix used for the object keys.
 * @returns fields + the list of files that were fully uploaded.
 */
export async function uploadSteam(req: Request): Promise<ParsedForm> {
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

            const result = checkFile(mimeType)
            if (!result.valid) {
                return fail(new Error(`error: ${result.error}`))
            }

            result.validator.on("error", (error) => {
                return fail(new Error(`Invalid file type' : 'Upload failed: ${error}`))
            });

            const guarded = file.pipe(result.sizeGuard);

            // Keep the uploads alive until they are done, then hand the metadata
            // back to the route. busboy does not await this handler itself.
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

                    const ext = sanitizeFilename(mimeType);
                    const base = `${Date.now()}-main`;
                    const mainKey = path.join("upload", "images", `${base}${ext}`);
                    const thumbKey = path.join("upload", "images", "thumbs", `${base}.jpg`); // always JPEG   

                    await Promise.all([
                        uploadToS3(mainStream.pipe(transformer), mainKey),
                        uploadToS3(thumbStream.pipe(thumbnailTransformer), thumbKey),
                    ]);

                    files.push({
                        fieldname,
                        filename,
                        mimeType,
                        captionText,
                        size: result.bytesRead,
                        path: mainKey,
                    });
                } else if (mimeType.startsWith('video/')) {
                    // --- video pipeline ---
                    // organize by date e.g. videos/2026-01/video.mp4
                    const ext = sanitizeFilename(mimeType)
                    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(ext)}`;
                    // organize by date e.g. videos/2026-01/video.mp4
                    const key = path.join('upload', 'videos', `${new Date().toISOString().slice(0, 7)}, ${uniqueName}`);

                    const upload = new Upload({
                        client: getS3Client(),
                        params: {
                            Bucket: process.env.S3_BUCKET,
                            Key: key,
                            Body: guarded,
                            ContentType: mimeType,
                        },
                    });

                    await upload.done();

                    // Queue for processing
                    await videoQueue.add('transcode', {
                        sourceKey: key,
                        filename,
                    });

                    files.push({
                        fieldname,
                        filename,
                        mimeType,
                        captionText,
                        size: result.bytesRead,
                        path: key,
                    });
                } else {
                    // --- generic file pipeline ---
                    const ext = sanitizeFilename(mimeType)
                    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(ext)}`;
                    const key = path.join('upload', 'files', `${uniqueName}`);

                    const passThrough = new PassThrough();

                    const upload = new Upload({
                        client: getS3Client(),
                        params: {
                            Bucket: process.env.S3_BUCKET,
                            Key: key,
                            Body: passThrough,
                            ContentType: mimeType,
                        },
                        queueSize: 4, // Concurrent part uploads
                        partSize: 5 * 1024 * 1024, // 5MB parts
                        leavePartsOnError: false,
                    });

                    upload.on('httpUploadProgress', (progress) => {
                        console.log(`Uploaded ${progress.loaded} of ${progress.total || 'unknown'} bytes`);
                    });

                    guarded.pipe(passThrough);

                    await upload.done();

                    files.push({
                        fieldname,
                        filename,
                        mimeType,
                        captionText,
                        size: result.bytesRead,
                        path: key,
                    });
                }
            })();

            pending.push(work);
            work.catch(fail);
        });

        // Resolve only after every file handler has finished uploading, so the
        // route never inserts half-uploaded files into the database.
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

async function uploadToS3(stream: Readable, key: string) {
    const upload = new Upload({
        client: getS3Client(),
        params: {
            Bucket: process.env.S3_BUCKET,
            Key: key,
            Body: stream,
        },
    });

    return upload.done();
}
