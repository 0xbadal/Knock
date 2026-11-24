import { EditContactInfo } from "@/components/Nav-bar/interfaces";
import { ApiResult } from "@/components/types/interfaces";

type editContact = { editable: boolean }
type contactMedia = { media: boolean }

export async function editUserContactInfo(info: EditContactInfo): Promise<ApiResult<editContact>> {
    try {
        const response = await fetch('/api/users/editContact', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({info}),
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

export async function getContactMediaData(info: EditContactInfo): Promise<ApiResult<contactMedia>> {
    try {
        const response = await fetch('/api/users/editContact', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({info}),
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
