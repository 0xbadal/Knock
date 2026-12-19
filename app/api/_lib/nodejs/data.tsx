import { ApiResult, Contacts, ContactInfo, InviteLinkResult, joinRoomList, ProfileInfo, UserInfo, SidebarPage } from "@/components/types/interfaces";
import { HistoryMessagesProps } from "../../_providers/message-provider";
import { authFetch } from "../http/auth-fetch";

// Reused while a request is still in flight so concurrent callers (two
// components mounting in the same tick, or React StrictMode's double effect)
// share one network round-trip instead of stacking duplicates.
let userdataRequest: Promise<ApiResult<UserInfo>> | null = null;
let contactInfoRequest: Promise<ApiResult<ContactInfo[]>> | null = null;
let invitelinkrequest: Promise<ApiResult<InviteLinkResult>> | null = null;
let joinroomrequest: Promise<ApiResult<joinRoomList>> | null = null;
let addcontactrequest: Promise<ApiResult<ProfileInfo>> | null = null;
let userSidebarDataRequest: Promise<ApiResult<SidebarPage>> | null = null;

export async function verify_userNumber(number: string | undefined): Promise<ApiResult<{ exist: boolean }>> {
    try {
        const response = await fetch('/api/users/number', {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ number }),
        });
        // Results are per-number, so do not share one in-flight promise
        // between lookups — a stale number would resolve the new one.
        const data = response.ok
            ? ((await response.json()) as { exist: boolean })
            : undefined;
        return { status: response.status, ok: response.ok, data };
    } catch (error) {
        throw new Error(`Something went wrong! status: ${error}`);
    }
}

export async function add_newContact(contactInfo: Contacts): Promise<ApiResult<ProfileInfo>> {
    if (addcontactrequest) return addcontactrequest;

    addcontactrequest = (async () => {
        try {
            const response = await authFetch('/api/users/addContact', {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                // Flat body: the route reads `req.body.number` (must be E.164).
                body: JSON.stringify(contactInfo),
            });

            const data = response.ok ? ((await response.json()) as ProfileInfo) : undefined;
            return { status: response.status, ok: response.ok, data };
        } catch (error) {
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            addcontactrequest = null;
        }
    })();

    return addcontactrequest;
}

export function get_userdata(): Promise<ApiResult<UserInfo>> {
    if (userdataRequest) return userdataRequest;

    userdataRequest = (async () => {
        try {
            const response = await authFetch('/api/users/userdata', {
                method: "GET",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
            });

            const data = response.ok ? ((await response.json()) as UserInfo) : undefined;
            return { status: response.status, ok: response.ok, data };
        } catch (error) {
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            userdataRequest = null;
        }
    })();

    return userdataRequest;
}

export async function get_userSidbarData(): Promise<ApiResult<SidebarPage>> {
    if (userSidebarDataRequest) return userSidebarDataRequest;

    userSidebarDataRequest = (async () => {
        try {
            const response = await fetch('/api/users/userSidebarInfo', {
                method: "GET",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
            });

            const data = response.ok ? ((await response.json()) as SidebarPage) : undefined;
            return { status: response.status, ok: response.ok, data };
        } catch (error) {
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            userSidebarDataRequest = null;
        }
    })();

    return userSidebarDataRequest;
}

export async function get_userContactInfo(): Promise<ApiResult<ContactInfo[]>> {
    if (contactInfoRequest) return contactInfoRequest;

    contactInfoRequest = (async () => {
        try {
            const response = await fetch('/api/users/userContactInfo', {
                method: "GET",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
            });

            const data = response.ok ? ((await response.json()) as ContactInfo[]) : undefined;
            return { status: response.status, ok: response.ok, data };
        } catch (error) {
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            contactInfoRequest = null;
        }
    })();

    return contactInfoRequest;
}

/** One entry in the server's merged message/media timeline. */
type HistoryItem = {
    id: string;
    seq: number;
    type: 'message' | 'media';
    text?: string;
    createdAt: string;
    sender?: { id: string; username: string; avatar: string | null } | null;
    file?: { name: string; size: number; type: string; downloadUrl: string } | null;
};

/** Wire shape of GET /api/users/:conversationId/history. */
type HistoryResponse = {
    items: HistoryItem[];
    pageInfo: { hasMore: boolean; nextCursor: number | null };
};

// Keyed by URL: one shared slot would hand conversation A's page to B.
const historyRequests = new Map<string, Promise<ApiResult<HistoryMessagesProps>>>();

/**
 * @dev One page of a conversation's history, oldest-to-newest.
 *
 * `beforeSeq` is the server's cursor (the seq of the oldest item already
 * loaded); pass `null` for the newest page. The server returns `items` from
 * two tables merged into one timeline, which is mapped onto the shape the
 * message list renders.
 */
export async function get_userHistoryMessages(
    beforeSeq: number | null,
    limit: number,
    conversationId: string | null,
): Promise<ApiResult<HistoryMessagesProps>> {
    // Guard here as well as in the caller: an empty id used to produce
    // `/api/users//history`, which Next collapsed and answered with a 404.
    if (!conversationId) {
        return { status: 400, ok: false, error: "No conversation selected" };
    }

    const params = new URLSearchParams();
    // The handler rejects beforeSeq < 1, so "newest page" must omit it.
    if (beforeSeq !== null && beforeSeq > 0) params.set('beforeSeq', String(beforeSeq));
    if (limit) params.set('limit', String(limit));

    const url = `/api/users/${encodeURIComponent(conversationId)}/history?${params.toString()}`;

    const inFlight = historyRequests.get(url);
    if (inFlight) return inFlight;

    const request = (async (): Promise<ApiResult<HistoryMessagesProps>> => {
        try {
            const response = await authFetch(url, {
                method: "GET",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
            });

            if (!response.ok) {
                const body = await response.json().catch(() => undefined) as { error?: string } | undefined;
                return { status: response.status, ok: false, error: body?.error };
            }

            const body = (await response.json()) as HistoryResponse;
            const items = body.items ?? [];

            return {
                status: response.status,
                ok: true,
                data: {
                    // Older pages are prepended by the caller, so each page is
                    // returned in the order the list expects (oldest first).
                    messages: items.map((item) => ({
                        id: item.id,
                        seq: item.seq,
                        from: item.sender?.id ?? '',
                        ...(item.type === 'media'
                            ? {
                                file: {
                                    mediaId: item.id,
                                    mimeType: item.file?.type ?? '',
                                    size: item.file?.size ?? 0,
                                    fileName: item.file?.name ?? '',
                                    fileUrl: item.file?.downloadUrl ?? '',
                                    // The content endpoint streams the file; the
                                    // thumbnail is not part of this payload.
                                    thumbUrl: '',
                                },
                            }
                            : { text: item.text ?? '' }),
                        createdAt: new Date(item.createdAt).toISOString(),
                    })),
                    nextCursor: body.pageInfo?.nextCursor ?? null,
                },
            };
        } catch (error) {
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            historyRequests.delete(url);
        }
    })();

    historyRequests.set(url, request);
    return request;
}

export async function get_inviteLink(): Promise<ApiResult<InviteLinkResult>> {
    if (invitelinkrequest) return invitelinkrequest;

    invitelinkrequest = (async () => {
        try {
            const response = await authFetch('/api/users/link', {
                method: "GET",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
            });
            const payload = response.ok
                ? ((await response.json()) as Record<string, unknown>)
                : undefined;
            // The Express route wraps the payload in `{ data, message }`;
            // accept a flat body too so `res.data.token` is always the token.
            const data = (payload?.data ?? payload) as InviteLinkResult | undefined;
            return { status: response.status, ok: response.ok, data };
        } catch (error) {
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            invitelinkrequest = null;
        }
    })();

    return invitelinkrequest;
}

export async function join_room(token: string): Promise<ApiResult<joinRoomList>> {
    if (joinroomrequest) return joinroomrequest;

    joinroomrequest = (async () => {
        try {
            const response = await authFetch('/api/users/join', {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ token }),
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
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            joinroomrequest = null;
        }
    })();

    return joinroomrequest;
}
