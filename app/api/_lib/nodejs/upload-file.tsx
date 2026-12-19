import { ApiResult } from "@/components/types/interfaces";
import { authFetch } from "../http/auth-fetch";

type uploadMedia = { success: boolean, count: number };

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

export async function uploadMediaFile(files: File[], text: string, toUserId: string): Promise<ApiResult<uploadMedia>> {
    try {
        const formData = new FormData();
        files.forEach(file => formData.append('files', file));

        const [first] = files;
        Object.entries({
            toUserId,
            type: first.type,
            name: first.name,
            size: first.size,
            captionText: text,
            lastModified: first.lastModified,
        }).forEach(([key, value]) => formData.append(key, String(value)));

        const response = await authFetch('/api/users/uploadFile', {
            method: 'POST',
            credentials: 'include',
            // Browser sets Content-Type: multipart/form-data
            body: formData,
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
