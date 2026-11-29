import "dotenv/config";
import { createRemoteJWKSet, jwtVerify, SignJWT } from "jose";
import type { Request, Response, NextFunction } from "express";
import { randomBytes } from "node:crypto";

// An empty JWT_SECRET (e.g. `JWT_SECRET=` in .env) is treated as unset: a
// zero-length key makes SignJWT/jwtVerify throw, which 500s every login.
// NOTE: with no configured secret the fallback changes on each boot, so
// existing sessions are invalidated on restart.
const secretValue = process.env.JWT_SECRET?.trim() || randomBytes(32).toString("hex");
export const jwtSecret = new TextEncoder().encode(secretValue);

export const SESSION_COOKIE = "token";
export const PENDING_COOKIE = "pending_token";

const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const PENDING_MAX_AGE = 60 * 15; // 15 minutes

function isProduction() {
    return process.env.NODE_ENV === "production";
}

function serializeCookie(name: string, value: string, maxAge: number) {
    return [
        `${name}=${value}`,
        "HttpOnly",
        "Path=/",
        `Max-Age=${maxAge}`,
        "SameSite=Lax",
        ...(isProduction() ? ["Secure"] : []),
    ].join("; ");
}

export function sessionCookie(token: string) {
    return serializeCookie(SESSION_COOKIE, token, SESSION_MAX_AGE);
}

export function pendingCookie(token: string) {
    return serializeCookie(PENDING_COOKIE, token, PENDING_MAX_AGE);
}

export function clearPendingCookie() {
    return serializeCookie(PENDING_COOKIE, "", 0);
}

export function clearSessionCookie() {
    return serializeCookie(SESSION_COOKIE, "", 0);
}

export async function createToken(userId: string): Promise<string> {
    return new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(jwtSecret);
}

/**
 * @param userId A unique userId of user.
 * @returns A short-lived proof that this browser started (or resumed) a signup that
 * has not finished phone verification yet. The OTP endpoints accept only this
 * cookie, so a phone number can never be attached to a different account.
 */
export async function createPendingToken(userId: string): Promise<string> {
    return new SignJWT({ scope: "phone_verification" })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setIssuedAt()
        .setExpirationTime("15m")
        .sign(jwtSecret);
}

function readCookie(req: Request, name: string): string | undefined {
    const header = req.headers.cookie;
    if (!header) return undefined;
    for (const part of header.split(";")) {
        const [key, ...rest] = part.trim().split("=");
        if (key === name) return rest.join("=");
    }
    return undefined;
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
    const token = readCookie(req, SESSION_COOKIE);
    if (!token) return res.status(401).json({ error: "Not authenticated" });
    try {
        const { payload } = await jwtVerify(token, jwtSecret, { algorithms: ["HS256"] });
        (req as Request & { userId?: string }).userId = payload.sub;
        next();
    } catch {
        return res.status(401).json({ error: "Invalid session" });
    }
}

type PendingRequest = Request & { pendingUserId?: string };

export async function requirePendingAuth(req: Request, res: Response, next: NextFunction) {
    const token = readCookie(req, PENDING_COOKIE);
    if (!token) {
        return res.status(401).json({
            error: "Your verification session has expired. Please log in again.",
            code: "NO_PENDING_SESSION",
        });
    }
    try {
        const { payload } = await jwtVerify(token, jwtSecret, { algorithms: ["HS256"] });
        if (payload.scope !== "phone_verification" || !payload.sub) {
            throw new Error("Not a phone-verification token");
        }
        (req as PendingRequest).pendingUserId = payload.sub;
        next();
    } catch {
        return res.status(401).json({
            error: "Your verification session has expired. Please log in again.",
            code: "NO_PENDING_SESSION",
        });
    }
}

export function pendingUserId(req: Request): string | undefined {
    return (req as PendingRequest).pendingUserId;
}

// Firebase ID tokens are RS256 JWTs signed by Google. Verifying them against
// Google's published keys proves Firebase actually completed a phone sign-in —
// no service-account key or firebase-admin dependency required.
let firebaseJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getFirebaseJwks() {
    if (!firebaseJwks) {
        firebaseJwks = createRemoteJWKSet(
            new URL(
                "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
            ),
        );
    }
    return firebaseJwks;
}

export async function verifyFirebaseIdToken(idToken: string) {
    const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
    if (!projectId) throw new Error("FIREBASE_PROJECT_ID is not set");

    const { payload } = await jwtVerify(idToken, getFirebaseJwks(), {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
        algorithms: ["RS256"],
        // The ID token is minted at the moment Firebase accepts the SMS code,
        // so it should be seconds old when it reaches us.
        maxTokenAge: "15m",
        clockTolerance: "30s",
    });
    return payload;
}
