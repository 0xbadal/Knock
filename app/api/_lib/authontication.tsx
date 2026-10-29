import { Userdata, ApiResult } from "@/components/types/interfaces";
import { readFieldErrors, readPayload, toErrorMessage } from "../helper";

type AuthResponse = { message?: string };

// One in-flight request per operation. A single shared slot would make a login
// issued while a signup is in flight return the signup promise.
let signupRequest: Promise<ApiResult<AuthResponse>> | null = null;
let loginRequest: Promise<ApiResult<AuthResponse>> | null = null;
let logoutRequest: Promise<ApiResult<AuthResponse>> | null = null;

export async function user_signup(data: Userdata): Promise<ApiResult<AuthResponse>> {
    if (signupRequest) return signupRequest;

    signupRequest = (async () => {
        try {
            const response = await fetch(`/api/users/signup`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data),
            });

            const payload = await readPayload(response);
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (payload as AuthResponse) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Signup failed (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
            };
        } catch {
            throw new Error("Something went wrong, please try again!");
        } finally {
            signupRequest = null;
        }
    })();

    return signupRequest;
}

export async function user_login(data: Userdata): Promise<ApiResult<AuthResponse>> {
    if (loginRequest) return loginRequest;

    loginRequest = (async () => {
        try {
            const response = await fetch('/api/users/login', {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(data)
            });

            const payload = await readPayload(response);
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (payload as AuthResponse) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Login failed (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
            };
        } catch {
            throw new Error("Something went wrong, please try again!");
        } finally {
            loginRequest = null;
        }
    })();

    return loginRequest;
}

export async function user_logout(): Promise<ApiResult<AuthResponse>> {
    if (logoutRequest) return logoutRequest;

    logoutRequest = (async () => {
        try {
            const response = await fetch('/api/users/logout', {
                method: "DELETE",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
            });

            const payload = await readPayload(response);
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (payload as AuthResponse) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Logout failed (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
            };
        } catch {
            throw new Error("Something went wrong, please try again!");
        } finally {
            logoutRequest = null;
        }
    })();

    return logoutRequest;
}
