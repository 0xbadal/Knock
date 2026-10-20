import { ApiResult, Contacts, InviteLinkResult, joinRoomList, ProfileInfo, UserInfo } from "@/components/types/interfaces";

// Placeholder until /userContactInfo has a real response shape the route
// currently returns the same profile payload as /userdata.
type ContactInfo = UserInfo;

// Reused while a request is still in flight so concurrent callers (two
// components mounting in the same tick, or React StrictMode's double effect)
// share one network round-trip instead of stacking duplicates.
let userdataRequest: Promise<ApiResult<UserInfo>> | null = null;
let contactInfoRequest: Promise<ApiResult<ContactInfo>> | null = null;
let invitelinkrequest: Promise<ApiResult<InviteLinkResult>> | null = null;
let joinroomrequest: Promise<ApiResult<joinRoomList>> | null = null;
let addcontactrequest: Promise<ApiResult<ProfileInfo>> | null=null;
let verifyusernumber: Promise<ApiResult<{ status: boolean }>> | null=null;

export async function verify_userNumber(number: string | undefined): Promise<ApiResult<{ status: boolean }>> {
    if (verifyusernumber) return verifyusernumber;

    verifyusernumber = (async ()=> {

        try {
            const response = await fetch('api/users/number', {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ number }),
            });
            const data = response.ok ? await response.json() : undefined;
            return { status: response.status, ok: response.ok, data };
        } catch (error) {
            throw new Error(`Something went wrong! status: ${error}`);
        } finally {
            verifyusernumber = null;
        }
    })();
    
    return verifyusernumber;
}

export async function add_newContact(contactInfo: Contacts): Promise<ApiResult<ProfileInfo>> {
    if (addcontactrequest) return addcontactrequest;

    addcontactrequest = (async ()=> {
        try {
            const response = await fetch('api/users/addContact', {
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
            const response = await fetch('api/users/userdata', {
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

export async function get_userContactInfo(): Promise<ApiResult<ContactInfo>> {
    if (contactInfoRequest) return contactInfoRequest;

    contactInfoRequest = (async () => {
        try {
            const response = await fetch('api/users/userContactInfo', {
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
            contactInfoRequest = null;
        }
    })();

    return contactInfoRequest;
}

export function buildInviteLink(room: string): string {
    const path = `/invite/${encodeURIComponent(room)}`;
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
}

export async function get_inviteLink(): Promise<ApiResult<InviteLinkResult>> {
    if (invitelinkrequest) return invitelinkrequest;

    invitelinkrequest = (async () => {
        try {
            const response = await fetch('api/users/link', {
                method: "GET",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
            });

            const data = response.ok ? await response.json() : undefined;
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
            const response = await fetch('api/users/join', {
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
