const baseUrl = "http://localhost:3000/api/users";

interface Userdata {
    username?: string;
    email: string;
    password: string;
    confirm_password?: string;
}

export interface UserInfo {
    username: string,
    room: string,
    email: string,
    avatar: string,
    messages: []
}

export async function user_signup(data: Userdata): Promise<Userdata | undefined> {
    try {
        const response = await fetch(`${baseUrl}/signup`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        
        if (!response.ok) {
            const body = await response.json().catch(() => null);
            throw new Error(`Signup failed (HTTP ${response.status}): ${JSON.stringify(body ?? {})}`);
        }
        return response.json() as Promise<Userdata>;
    } catch (error) {
        throw new Error(`Something went wrong! status: ${error}`);
    }
}

export async function user_login(data: Userdata): Promise<Userdata | undefined> {
    try {
        const response = await fetch(`${baseUrl}/login`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json() as Promise<Userdata>;
    } catch (error) {
        throw new Error(`Something went wrong! status: ${error}`);
    }
}

export interface ApiResult<T> {
    status: number;
    ok: boolean;
    data?: T;
}

export async function get_userdata(): Promise<ApiResult<UserInfo>> {
    try {
        const response = await fetch(`${baseUrl}/userdata`, {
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
    }
}

export async function user_logout() {
    try {
        const response = await fetch(`${baseUrl}/logout`, {
            method: "DELETE",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json();
    } catch (error) {
        throw new Error(`Something went wrong! status: ${error}`);
    }
}

export function buildInviteLink(room: string): string {
    const path = `/invite/${encodeURIComponent(room)}`;
    if (typeof window === "undefined") return path;
    return `${window.location.origin}${path}`;
}

export async function get_inviteLink(): Promise<ApiResult<{ room: string }>> {
    try {
        const response = await fetch(`${baseUrl}/link`, {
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
    }
}

export async function join_room(room: string): Promise<ApiResult<{ room: string; alreadyJoined: boolean }>> {
    try {
        const response = await fetch(`${baseUrl}/join`, {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ room }),
        });

        const data = response.ok ? await response.json() : undefined;
        return { status: response.status, ok: response.ok, data };
    } catch (error) {
        throw new Error(`Something went wrong! status: ${error}`);
    }
}
