import { Transform } from "stream";

export type FileCheck =
    | { valid: true, sizeGuard: Transform, bytesRead: number, validator:Transform }
    | { valid: false; status: number; error: string };

interface ErrorMessage {
    statusCode?: number;
    status?: number;
}   

const ALLOWED = new Set([
    // ── Images (10 MB) ──
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "image/avif",
    "image/heic",        // iPhone camera default
    "image/heif",

    // ── Video (500 MB) ──
    "video/mp4",
    "video/webm",
    "video/quicktime",   // .mov (iPhone)
    "video/x-m4v",       // .m4v (iPhone)
    "video/3gpp",        // older Android
    "video/3gpp2",

    // ── Audio (if you support voice notes) ──
    "audio/mpeg",        // .mp3
    "audio/mp4",         // .m4a
    "audio/ogg",         // .ogg / .oga
    "audio/wav",
    "audio/webm",        // .weba (Chrome screen recording)
    "audio/opus",

    // ── Documents (100 MB) ──
    "application/zip",
    "application/x-zip-compressed",
    "application/pdf",
    "application/msword",                                            // .doc
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document", // .docx
    "application/vnd.ms-excel",                                      // .xls
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",       // .xlsx
    "application/vnd.ms-powerpoint",                                   // .ppt
    "application/vnd.openxmlformats-officedocument.presentationml.presentation", // .pptx
    "text/plain",
    "text/csv",
    "text/markdown",
    "application/rtf",
    "application/epub+zip",
]);

/**
 * @dev Whitelisting the extension against the allowed types, so a user can't upload 
 * a shell.php with Content-Type: image/png and end up with a .php on disk.
 */
const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/avif": ".avif",
  "image/heic": ".heic",
  "image/heif": ".heif",
  "application/zip": ".zip",
  "application/x-zip-compressed": ".zip",
  "application/pdf": ".pdf",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov",
  "video/x-m4v": ".m4v",
  "video/3gpp": ".3gp",
  "video/3gpp2": ".3g2",
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/ogg": ".ogg",
  "audio/wav": ".wav",
  "audio/webm": ".weba",
  "audio/opus": ".opus",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.ms-powerpoint": ".ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "text/plain": ".txt",
  "text/csv": ".csv",
  "text/markdown": ".md",
  "application/rtf": ".rtf",
  "application/epub+zip": ".epub",
};

export function checkFile(mimeType: string): FileCheck {
    if (!ALLOWED.has(mimeType)) {
        return { valid: false, status: 415, error: `Type ${mimeType} not allowed` };
    }

    // Determine per-type limit
    let maxBytes: number;
    if (mimeType.startsWith("image/")) {
        maxBytes = 10 * 1024 * 1024;
    } else if (mimeType.startsWith("video/")) {
        maxBytes = 500 * 1024 * 1024;
    } else if (mimeType.startsWith("audio/")) {
        maxBytes = 25 * 1024 * 1024;
    } else {
        maxBytes = 100 * 1024 * 1024;
    }

    // Transform that enforces the per-type limit and counts real bytes
    let bytesRead = 0;
    const sizeGuard = new Transform({
        transform(chunk, _enc, callback) {
            bytesRead += chunk.length;
            if (bytesRead > maxBytes) {
                const err = new Error(`File exceeds ${maxBytes / 1024 / 1024}MB limit`);
                (err as any).status = 415;
                this.destroy(err);
                return;
            }
            callback(null, chunk);
        },
    });

    // Buffer up to the first 4100 bytes to detect file type
    const chunks: Buffer[] = [];
    let bytesReaded: number = 0;
    let validated = false;

    // Validate File Type by Magic Bytes
    async function validateBufferedBytes() {
      if (validated) {
        return;
      }

      const buffer = Buffer.concat(chunks, bytesReaded);
      const { fileTypeFromBuffer } = await import('file-type'); // ESM-only package
      const detectedType = await fileTypeFromBuffer(buffer);

      if (!detectedType || !ALLOWED.has(detectedType.mime)) {
        return { valid: false, status: 415, error: `nvalid file type ${detectedType?.mime} not allowed` };
      }
      validated = true;
    }

    const validator = new Transform({
      async transform(chunk, encoding, callback) {
        try {
          if (!validated && bytesReaded < 4100) {
            chunks.push(chunk);
            bytesReaded += chunk.length;

            if (bytesReaded < 4100) {
              return callback();
            }

            await validateBufferedBytes();
            for (const bufferedChunk of chunks) {
              this.push(bufferedChunk);
            }
            chunks.length = 0;
          } else {
            this.push(chunk);
          }

          callback();
        } catch (error: any) {
          callback(error);
        }
      },

      async flush(callback) {
        try {
          await validateBufferedBytes();
          for (const bufferedChunk of chunks) {
            this.push(bufferedChunk);
          }
          callback();
        } catch (error) {
          callback(error);
        }
      },
    });

    return { valid: true, sizeGuard, bytesRead, validator };  // size is enforced by the streaming sizeGuard
}

export function sanitizeFilename(mimeType: string) {
    // Instead of path.extname(filename):
    const ext = EXT_BY_MIME[mimeType] ?? "";
    return ext;
}
