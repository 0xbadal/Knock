import { Router } from 'express';
import type { Request, Response } from 'express';
import { hashPassword, verifyPassword } from '../utils/password.ts';
import { signupSchema, loginSchema } from '../utils/zod_validation.ts';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import { createToken, requireAuth } from '../../lib/auth.ts';
import { randomBytes } from 'crypto';

const authRouter = Router();

authRouter.post('/api/users/signup', async (req: Request, res: Response) => {
    const result = await signupSchema.safeParseAsync(req.body);

    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { username, email, password, } = result.data;

    const hash = await hashPassword(password);
    const roomId = randomBytes(24).toString('hex'); // e.g. "a3f1c9e8b2d47f06..."

    // Send to prisma/mongoose
    await prisma.user.create({
        data: {
            name: username,
            email: email,
            password: hash,
            room: roomId
        }
    })

    res.status(200).json({ message: 'success' });
});

authRouter.post('/api/users/login', async (req: Request, res: Response) => {
    const result = await loginSchema.safeParseAsync(req.body);

    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { email, password } = result.data;

    // Get the hashed password from prisma/mongoose
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, password: true } });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const ok = await verifyPassword(user.password, password);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    const token = await createToken(user.id);
    res.setHeader("Set-Cookie", `token=${token}; HttpOnly; Path=/; Max-Age=604800; SameSite=Lax`);
    res.status(200).json({ message: 'success' });
});

authRouter.delete('/api/users/logout', requireAuth, async (req: Request, res: Response) => {
    res.setHeader("Set-Cookie", "token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
    res.status(200).json({ message: 'logged out' });
});

export { authRouter };
