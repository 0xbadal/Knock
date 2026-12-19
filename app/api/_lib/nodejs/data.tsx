import { ApiResult, Contacts, ContactInfo, InviteLinkResult, joinRoomList, ProfileInfo, UserInfo, MessageContext, MessagePage, UserSidebarData, SidebarPage } from "@/components/types/interfaces";
import { authFetch } from "../http/auth-fetch";

// Reused while a request is still in flight so concurrent callers (two
// components mounting in the same tick, or React StrictMode's double effect)
// share one network round-trip instead of stacking duplicates.
let userdataRequest: Promise<ApiResult<UserInfo>> | null = null;
let contactInfoRequest: Promise<ApiResult<ContactInfo[]>> | null = null;
let invitelinkrequest: Promise<ApiResult<InviteLinkResult>> | null = null;
let joinroomrequest: Promise<ApiResult<joinRoomList>> | null = null;
let addcontactrequest: Promise<ApiResult<ProfileInfo>> | null = null;
let userMessagesRequest: Promise<ApiResult<MessagePage>> | null = null;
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

export async function get_userHistoryMessages(cursor: number, limit: number, conversationId: string | null): Promise<ApiResult<MessagePage>> {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', String(cursor));
    if (limit) params.set('limit', String(limit));

    if (userMessagesRequest) return userMessagesRequest;

    userMessagesRequest = (async () => {
        try {
            const response = await fetch(`/api/users/${conversationId}/history/${params}`, {
                method: "GET",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ cursor, limit }),
            });

            const data = response.ok ? ((await response.json()) as MessagePage) : undefined;
            return { status: response.status, ok: response.ok, data };
        } catch (error) {
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            userMessagesRequest = null;
        }
    })();

    return userMessagesRequest;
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
