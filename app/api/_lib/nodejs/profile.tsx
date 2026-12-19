import { EditContactInfo } from "@/components/Nav-bar/interfaces";
import { ApiResult } from "@/components/types/interfaces";
import { authFetch } from "../http/auth-fetch";

type editContact = { editable: boolean }
type contactMedia = { media: boolean }

/**
 * One media row as returned by `GET /api/users/contactMedia/:userId`.
 * `fileUrl` points at the real file, `thumbUrl` at the generated thumbnail.
 */
export type ContactMediaItem = {
  mediaId: string;
  mediaType: "media" | "docs";
  mimeType: string;
  name: string;
  size: number;
  fileUrl: string;
  thumbUrl: string;
  createdAt: string;
}

type contactMediaMetadata = {
  success: boolean;
  files: ContactMediaItem[];
}

export async function editUserContactInfo(info: EditContactInfo): Promise<ApiResult<editContact>> {
    try {
        const response = await authFetch('/api/users/editContact', {
            method: 'PATCH',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contactNumber: info.phoneNumber,
                firstName: info.firstName,
                lastName: info.lastName ?? "",
            }),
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
    console.error("Something went wrong during clearing user chat:", error);
    return {
      status: 0,
      ok: false,
      data: undefined,
      error: error instanceof Error ? error.message : 'Network error',
    };
  }
}

export async function getContactMediaMetaData(userId: string): Promise<ApiResult<contactMediaMetadata>> {
    try {
        const response = await authFetch(`/api/users/contactMedia/${userId}`, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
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
    console.error("Something went wrong during clearing user chat:", error);
    return {
      status: 0,
      ok: false,
      data: undefined,
      error: error instanceof Error ? error.message : 'Network error',
    };
  }
}

export async function getContactMediaData(userId: string): Promise<ApiResult<contactMedia>> {
    try {
        const response = await authFetch(`/api/users/contactMediaData/${userId}`, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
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
    console.error("Something went wrong during clearing user chat:", error);
    return {
      status: 0,
      ok: false,
      data: undefined,
      error: error instanceof Error ? error.message : 'Network error',
    };
  }
}
