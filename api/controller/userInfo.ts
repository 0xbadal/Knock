import { Router } from 'express';
import type { Request, Response } from 'express';
import { hashPassword, verifyPassword } from './utils/password.ts';
import { signupSchema, loginSchema } from './validation.ts';
import * as z from "zod";
import { prisma } from '../lib/prisma.ts';

const router = Router();

router.post('/api/users/signup', async (req: Request, res: Response) => {
    const result = await signupSchema.safeParseAsync(req.body);

    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { username, email, password, confirm_password } = result.data;

    const hash = await hashPassword(password);

    // Send to prisma/mongoose
    // await prisma.user.create({result.data: {}})

    res.status(200).json({ message: 'success' });
});

router.post('/api/users/login', async (req: Request, res: Response) => {
    const result = await loginSchema.safeParseAsync(req.body);

    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { email, password } = result.data;

    const user = await prisma.user.findUnique({ where: { email } });
    // if (!user) return res.status(401).json({ error: "Invalid credentials" });

    // Get the hashed password from prisma/mongoose
    // const hash_password = 

    // const ok = await verifyPassword(hash_password, password);
    // if (!ok) return res.status(401).json({ error: "Invalid credentials" });

    res.status(200).json({ message: 'success' });
});

export {router};
