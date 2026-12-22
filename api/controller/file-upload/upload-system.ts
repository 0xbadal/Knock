import crypto from 'crypto'
import path from 'path'
import busboy from 'busboy'
import { execa } from 'execa'
import sharp from 'sharp'
import { Request } from 'express';
import { Readable } from 'stream';
import { PassThrough } from 'stream';
import { pipeline } from 'stream/promises';
import { Queue } from 'bullmq'
import fs, { createWriteStream } from 'fs'
import fsp from 'fs/promises'
import { checkFile, sanitizeFilename } from '../middleware/validate-upload';
import { ParsedFile, ParsedForm } from './interfaces';
import { generateBestThumbnail } from './thumbnail/video-thumbnail';
import { addTitleOverlay } from './thumbnail/overlay';

/**
 * @dev It's a separate redis instance (or managed service) for the video pipeline. It has nothing to do with mqtt.
 * Used for Job state (pending → active → done), retry counts, progress.
 * Without it video uploads still work, but won't get transcoded.
 */

/** Local mirror of the S3 layout; also the root served by `/local-s3/uploads`. */
const UPLOAD_ROOT = './local-s3/uploads';

/**
 * Build the transcode queue lazily and defensively: a missing/invalid
 * REDIS_URL must not crash the module (which would break image uploads too).
 */
function createVideoQueue(): Queue | null {
    const redisUrl = process.env.REDIS_URL?.trim();
    if (!redisUrl) return null;
    try {
        const url = new URL(redisUrl);
        return new Queue('video-processing', {
            connection: {
                host: url.hostname,
                port: parseInt(url.port) || 6379,
            },
        });
    } catch (err) {
        console.error('Invalid REDIS_URL, video transcoding is disabled:', err);
        return null;
    }
}

const videoQueue = createVideoQueue();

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
export async function uploadDiskSteam(req: Request): Promise<ParsedForm> {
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
            const captionText: string = info.fileCaption ?? "";

            const result = checkFile(mimeType)
            if (!result.valid) {
                return fail(new Error(`error: ${result.error}`))
            }

            result.validator.on("error", (error) => {
                return fail(new Error(`Invalid file type' : 'Upload failed: ${error}`))
            });

            const guarded = file.pipe(result.sizeGuard);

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

                    const base = `${crypto.randomUUID()}-main`;
                    // `transformer` below always encodes JPEG, so the stored
                    // extension must be .jpg regardless of the source type;
                    // otherwise the static server sends the wrong Content-Type.
                    const mainKey = path.join("images", `${base}.jpg`);
                    const thumbKey = path.join("images", "thumbs", `${base}.jpg`); // always JPEG   

                    // write both files to disk first
                    await Promise.all([
                        uploadToLocal(mainStream.pipe(transformer), mainKey),
                        uploadToLocal(thumbStream.pipe(thumbnailTransformer), thumbKey),
                    ]);
                    const dimensions = await sharp(path.join(UPLOAD_ROOT, mainKey)).metadata();
                    const mainStat = await fsp.stat(path.join(UPLOAD_ROOT, mainKey));

                    // Now the thumbnail exists on disk, apply overlay. Both
                    // paths must be absolute (under UPLOAD_ROOT); the keys above
                    // are relative to the static root.
                    if (captionText) {
                        const thumbAbs = path.join(UPLOAD_ROOT, thumbKey);
                        const titledAbs = path.join(
                            UPLOAD_ROOT,
                            "images",
                            "thumbs",
                            `${base}_titled.jpg`,
                        );
                        const result = await addTitleOverlay(thumbAbs, captionText, titledAbs);
                        // addTitleOverlay() returns the input path when the
                        // image is too small to draw on.
                        if (result !== thumbAbs) {
                            await fsp.rename(titledAbs, thumbAbs);
                        }
                    }

                    files.push({
                        filename,
                        mimeType,
                        size: mainStat.size,
                        width: dimensions.width, height: dimensions.height,
                        filePath: mainKey,
                        thumbPath: thumbKey,
                    });
                } else if (mimeType.startsWith('video/')) {
                    // --- video pipeline ---
                    const ext = sanitizeFilename(mimeType)
                    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
                    // Keys are relative to UPLOAD_ROOT (the static server root),
                    // so e.g. videos/2026-01/<id>.mp4.
                    const videoKey = path.join(
                        'videos',
                        `${new Date().toISOString().slice(0, 7)}`,
                        uniqueName,
                    );
                    const videoPath = path.join(UPLOAD_ROOT, videoKey);
                    // generateBestThumbnail() treats its second argument as an
                    // output directory and writes thumbnail.jpg inside it.
                    const thumbDir = path.join(UPLOAD_ROOT, `${videoKey}-thumb`);

                    await ensureParentDir(videoPath);

                    // Write the whole video first: the thumbnail generator needs
                    // the finished file on disk before it can seek into it.
                    await pipeline(guarded, createWriteStream(videoPath));
                    const dimensions = await execa('ffprobe', [
                        '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                        'stream=width,height:stream_side_data=rotation', '-of', 'json', videoPath,
                    ]).then(({ stdout }) => {
                        const stream = JSON.parse(stdout).streams[0];
                        const rotated = stream.side_data_list?.some((s: {rotation?: number}) => Math.abs(s.rotation ?? 0) === 90);
                        return rotated ? { width: stream.height, height: stream.width }
                            : { width: stream.width, height: stream.height };
                    }).catch(() => ({}));
                    const videoStat = await fsp.stat(videoPath);

                    const thumbnailPath = await generateBestThumbnail(videoPath, thumbDir, {
                        outputWidth: 1280,
                        outputHeight: 720,
                        title: captionText,
                    }).catch((err: unknown) => {
                        // A thumbnail is nice-to-have; never lose the video over it.
                        console.error('Could not generate video thumbnail:', err);
                        return "";
                    });
                    // Store the thumbnail relative to UPLOAD_ROOT, matching filePath.
                    const thumbKey = thumbnailPath
                        ? path.relative(UPLOAD_ROOT, thumbnailPath)
                        : "";

                    // Queue for processing. A missing Redis should not lose the
                    // already-written file, so this is best-effort.
                    if (videoQueue) {
                        await videoQueue.add('transcode', {
                            sourceKey: videoKey,
                            filename,
                        }).catch((err: unknown) => {
                            console.error('Could not queue video for transcoding:', err);
                        });
                    }

                    files.push({
                        filename,
                        mimeType,
                        ...dimensions,
                        size: videoStat.size,
                        filePath: videoKey,
                        thumbPath: thumbKey,
                    });
                } else {
                    // --- generic file pipeline ---
                    const ext = sanitizeFilename(mimeType)
                    const uniqueName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
                    const fileKey = path.join('files', uniqueName);
                    const filePath = path.join(UPLOAD_ROOT, fileKey);

                    await ensureParentDir(filePath);
                    await pipeline(guarded, createWriteStream(filePath));
                    const fileStat = await fsp.stat(filePath);

                    files.push({
                        filename,
                        mimeType,
                        size: fileStat.size,
                        filePath: fileKey,
                        thumbPath: "",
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

/** Create a directory (and any missing parents). */
async function ensureDir(dirPath: string) {
    await fsp.mkdir(dirPath, { recursive: true });
}

/** Create the directory that will contain a file. */
async function ensureParentDir(filePath: string) {
    await ensureDir(path.dirname(filePath));
}

async function uploadToLocal(stream: Readable, key: string) {
    const filePath = path.join(UPLOAD_ROOT, key);
    await ensureParentDir(filePath);
    const writeStream = createWriteStream(filePath);
    await new Promise<void>((resolve, reject) => {
        stream.pipe(writeStream);
        writeStream.on("finish", resolve);
        writeStream.on("error", reject);
        stream.on("error", reject);
    });
}
