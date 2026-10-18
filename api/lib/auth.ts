import "dotenv/config";
import { SignJWT, jwtVerify } from "jose";
import type { Request, Response, NextFunction } from "express";
import { randomBytes } from "node:crypto";

// An empty JWT_SECRET (e.g. `JWT_SECRET=` in .env) is treated as unset: a
// zero-length key makes SignJWT/jwtVerify throw, which 500s every login.
// NOTE: with no configured secret the fallback changes on each boot, so
// existing sessions are invalidated on restart.
const secretValue = process.env.JWT_SECRET?.trim() || randomBytes(32).toString("hex");
export const jwtSecret = new TextEncoder().encode(secretValue);

export async function createToken(userId: string): Promise<string> {
    return new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setIssuedAt()
        .setExpirationTime("7d")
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
    const token = readCookie(req, "token");
    if (!token) return res.status(401).json({ error: "Not authenticated" });
    try {
        const { payload } = await jwtVerify(token, jwtSecret);
        (req as Request & { userId?: string }).userId = payload.sub;
        next();
    } catch {
        return res.status(401).json({ error: "Invalid session" });
    }
}
