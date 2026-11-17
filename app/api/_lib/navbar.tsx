import { ApiResult } from "@/components/types/interfaces";

type clearChat = { cleared: boolean };
type blockUser = { blocked: boolean };
type deleteChat = { deleted: boolean };
type reportUser = { reported: boolean };

export async function clearUserChat(contactNumber: string): Promise<ApiResult<clearChat>> {
    try {
        const response = await fetch('/api/users/clearchat', {
            method: 'DELETE',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({contactNumber}),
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

export async function blockUser(contactNumber: string): Promise<ApiResult<blockUser>> {
    try {
        const response = await fetch('/api/users/blockuser', {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({contactNumber}),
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

export async function deleteUserChat(contactNumber: string): Promise<ApiResult<deleteChat>> {
    try {
        const response = await fetch('/api/users/deletechat', {
            method: 'DELETE',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({contactNumber}),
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

export async function reportUser(contactNumber: string): Promise<ApiResult<reportUser>> {
    try {
        const response = await fetch('/api/users/reportuser', {
            method: 'DELETE',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({contactNumber}),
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
