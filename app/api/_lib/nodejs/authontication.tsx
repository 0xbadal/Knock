import { Userdata, ApiResult } from "@/components/types/interfaces";
import { readFieldErrors, readPayload, toErrorMessage, } from "../../helper";

type AuthResponse = { message?: string; code?: string };
type OtpStatusResponse = { email?: string; username?: string };

// One in-flight request per operation. A single shared slot would make a login
// issued while a signup is in flight return the signup promise.
let signupRequest: Promise<ApiResult<AuthResponse>> | null = null;
let loginRequest: Promise<ApiResult<AuthResponse>> | null = null;
let googleAuthSignup: Promise<ApiResult<AuthResponse>> | null = null;
let otpStatusRequest: Promise<ApiResult<OtpStatusResponse>> | null = null;
let otpSendRequest: Promise<ApiResult<AuthResponse>> | null = null;
let otpVerifyRequest: Promise<ApiResult<AuthResponse>> | null = null;
let logoutRequest: Promise<ApiResult<AuthResponse>> | null = null;
let forgetPasswordRequest: Promise<ApiResult<AuthResponse>> | null = null;
let resetPasswordRequest: Promise<ApiResult<AuthResponse>> | null = null;

export async function user_signup(data: Userdata): Promise<ApiResult<AuthResponse>> {
    if (signupRequest) return signupRequest;

    signupRequest = (async () => {
        try {
            const response = await fetch(`/api/users/signup`, {
                method: "POST",
                credentials: "include",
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
            const body = (payload ?? null) as AuthResponse | null;
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (body ?? undefined) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Login failed (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
                code: body?.code,
            };
        } catch {
            throw new Error("Something went wrong, please try again!");
        } finally {
            loginRequest = null;
        }
    })();

    return loginRequest;
}

export async function google_auth_signup(tokenId: string): Promise<ApiResult<AuthResponse>> {
    if (googleAuthSignup) return googleAuthSignup;

    googleAuthSignup = (async () => {
        try {
            const response = await fetch('/api/users/googleAuthSignup', {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${tokenId}`,
                },
            });

            const payload = await readPayload(response);
            const body = (payload ?? null) as AuthResponse | null;
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (body ?? undefined) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Login failed (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
                code: body?.code,
            };
        } catch {
            throw new Error("Something went wrong, please try again!");
        } finally {
            googleAuthSignup = null;
        }
    })();

    return googleAuthSignup;
}

// Which account is waiting for phone verification, so the /otp page can show
// the signup email and reject visitors who skipped signup/login.
export async function user_otp_status(): Promise<ApiResult<OtpStatusResponse>> {
    if (otpStatusRequest) return otpStatusRequest;

    otpStatusRequest = (async () => {
        try {
            const response = await fetch('/api/users/otp/status', {
                method: "GET",
                credentials: "include",
                cache: "no-store",
            });

            const payload = await readPayload(response);
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (payload as OtpStatusResponse) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Could not load verification session (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
            };
        } catch {
            throw new Error("Something went wrong, please try again!");
        } finally {
            otpStatusRequest = null;
        }
    })();

    return otpStatusRequest;
}

export async function user_otp_send(number: string): Promise<ApiResult<AuthResponse>> {
    if (otpSendRequest) return otpSendRequest;

    otpSendRequest = (async () => {
        try {
            const response = await fetch('/api/users/otp/send', {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ number }),
            });

            const payload = await readPayload(response);
            const body = (payload ?? null) as AuthResponse | null;
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (body ?? undefined) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Could not send the code (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
                code: body?.code,
            };
        } catch (error) {
            return {
                status: 0,
                ok: false,
                data: undefined,
                error: error instanceof Error ? error.message : 'Network error',
            };
        } finally {
            otpSendRequest = null;
        }
    })();

    return otpSendRequest;
}

export async function user_otp_verify(idToken: string): Promise<ApiResult<AuthResponse>> {
    if (otpVerifyRequest) return otpVerifyRequest;

    otpVerifyRequest = (async () => {
        try {
            const response = await fetch('/api/users/otp/verify', {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ idToken }),
            });

            const payload = await readPayload(response);
            const body = (payload ?? null) as AuthResponse | null;
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (body ?? undefined) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Could not verify the code (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
                code: body?.code,
            };
        } catch (error) {
            return {
                status: 0,
                ok: false,
                data: undefined,
                error: error instanceof Error ? error.message : 'Network error',
            };
        } finally {
            otpVerifyRequest = null;
        }
    })();

    return otpVerifyRequest;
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

export async function user_forgetPassword(email: string): Promise<ApiResult<AuthResponse>> {
    if (forgetPasswordRequest) return forgetPasswordRequest;

    forgetPasswordRequest = (async () => {
        try {
            const response = await fetch('/api/users/forgetPassword', {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ email })
            });

            const payload = await readPayload(response);
            return {
                status: response.status,
                ok: response.ok,
                data: response.ok ? (payload as AuthResponse) : undefined,
                error: response.ok
                    ? undefined
                    : toErrorMessage(payload, `Could not send reset link (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
            };
        } catch {
            throw new Error("Something went wrong, please try again!");
        } finally {
            forgetPasswordRequest = null;
        }
    })();

    return forgetPasswordRequest;
}

export async function user_resetPassword(data: {
    token: string;
    password: string;
    confirm_password: string;
}): Promise<ApiResult<AuthResponse>> {
    if (resetPasswordRequest) return resetPasswordRequest;

    resetPasswordRequest = (async () => {
        try {
            const response = await fetch('/api/users/resetPassword', {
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
                    : toErrorMessage(payload, `Could not reset password (HTTP ${response.status})`),
                fieldErrors: readFieldErrors(payload),
            };
        } catch {
            throw new Error("Something went wrong, please try again!");
        } finally {
            resetPasswordRequest = null;
        }
    })();

    return resetPasswordRequest;
}
