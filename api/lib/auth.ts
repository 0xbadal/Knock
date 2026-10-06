import "dotenv/config";
import { SignJWT, jwtVerify } from "jose";
import type { Request, Response, NextFunction } from "express";
import { randomBytes } from "node:crypto";

const secret = new TextEncoder().encode(
    process.env.JWT_SECRET ?? randomBytes(32).toString("hex")
);

export async function createToken(userId: string): Promise<string> {
    return new SignJWT({})
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(userId)
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(secret);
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
        const { payload } = await jwtVerify(token, secret);
        (req as any).userId = payload.sub;
        next();
    } catch {
        return res.status(401).json({ error: "Invalid session" });
    }
}
