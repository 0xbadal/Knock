import { ApiResult } from "@/components/types/interfaces";
import { authFetch, redirectToLogin } from "../http/auth-fetch";

/** Metadata returned when the user opens a single media file. */
export type RetrivedMedia = {
    success: boolean;
    mediaId: string;
    mediaType: "media" | "docs";
    mimeType: string;
    name: string;
    size: number;
    fileUrl: string;
    thumbUrl: string;
    createdAt: string;
};

export function uploadMediaFile(file: File, caption: string, peer: string,
    signal: AbortSignal, progress: (loaded: number) => void, uploadId: string) {
    return new Promise<void>((resolve, reject) => {
        const body = new FormData();
        body.append("toUserId", peer);
        body.append("uploadId", uploadId);
        body.append("captionText", caption);
        body.append("files", file);
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/users/uploadFile");
        xhr.responseType = "json";
        xhr.upload.onprogress = e => {
            if (e.lengthComputable) progress(Math.round(file.size * e.loaded / e.total));
        };
        const abort = () => xhr.abort();
        signal.addEventListener("abort", abort, { once: true });
        xhr.onloadend = () => signal.removeEventListener("abort", abort);
        xhr.onerror = xhr.onabort = () => reject(new Error("Upload interrupted"));
        xhr.onload = () => {
            if (xhr.status === 401) redirectToLogin();
            if (xhr.status === 200 && xhr.response?.success && xhr.response.count === 1) {
                resolve();
            } else reject(new Error("Upload failed"));
        };
        xhr.send(body);
    });
}

export async function retriveMedia(mediaId: string): Promise<ApiResult<RetrivedMedia>> {
    try {
        const response = await authFetch(`/api/users/retriveMedia/${encodeURIComponent(mediaId)}`, {
            method: 'GET',
            credentials: 'include',
        });

        const payload = await response.json().catch(() => null);

        return {
            status: response.status,
            ok: response.ok,
            data: response.ok ? payload : undefined,
            error: response.ok
                ? undefined
                : payload?.error ?? payload?.message ?? `HTTP ${response.status}`,
        };
    } catch (error) {
        // Network failure, CORS, etc.
        console.error("Something went wrong during uploading file:", error);
        return {
            status: 0,
            ok: false,
            data: undefined,
            error: error instanceof Error ? error.message : 'Network error',
        };
    }
}
