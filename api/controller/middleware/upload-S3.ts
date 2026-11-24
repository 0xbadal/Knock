import crypto from 'crypto'
import path from 'path'
import busboy from 'busboy'
import sharp from 'sharp'
import { Request } from 'express';
import { Readable, Transform } from 'stream';
import { PassThrough } from 'stream';
import { Queue } from 'bullmq'
import { Upload } from "@aws-sdk/lib-storage";
import { s3 } from '../utils/s3';

export interface ParsedFile {
    fieldname: string;
    filename: string;
    mimeType: string;
    size: number;
    path: string; // where it was saved (S3 key here)
}

export interface ParsedForm {
    fields: Record<string, string>; // metadata
    files: ParsedFile[]; // files
}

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
export async function uploadSteam(req: Request, uploadDir: string): Promise<ParsedForm> {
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

                    const mainKey = `${uploadDir}/images/${Date.now()}-main.jpg`;
                    const thumbKey = `${uploadDir}/images/thumbs/${Date.now()}-thumb.jpg`;

                    await Promise.all([
                        uploadToS3(mainStream.pipe(transformer), mainKey),
                        uploadToS3(thumbStream.pipe(thumbnailTransformer), thumbKey),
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
                    // organize by date e.g. videos/2026-01/video.mp4
                    const key = `${uploadDir}/videos/${new Date().toISOString().slice(0, 7)}/${filename}`;

                    const upload = new Upload({
                        client: s3,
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
                        size: bytesRead,
                        path: key,
                    });
                } else {
                    // --- generic file pipeline ---
                    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${path.extname(filename)}`;
                    const key = `${uploadDir}/files/${uniqueName}`;

                    const passThrough = new PassThrough();

                    const upload = new Upload({
                        client: s3,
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
                        size: bytesRead,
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
        client: s3,
        params: {
            Bucket: process.env.S3_BUCKET,
            Key: key,
            Body: stream,
        },
    });

    return upload.done();
}
