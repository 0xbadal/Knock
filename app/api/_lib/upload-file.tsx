import { ApiResult } from "@/components/types/interfaces";

type uploadMedia = { success: boolean, count: number };

export async function uploadMediaFile(files: File[], toUserId: string): Promise<ApiResult<uploadMedia>> {
    try {
        const formData = new FormData();
        files.forEach(file => formData.append('files', file));

        const [first] = files;
        Object.entries({
            toUserId,
            type: first.type,
            name: first.name,
            size: first.size,
            lastModified: first.lastModified,
        }).forEach(([key, value]) => formData.append(key, String(value)));

        const response = await fetch('/api/users/uploadFile', {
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
