import { Router } from 'express';
import type { Request, Response } from 'express';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import { requireAuth } from '../../lib/auth.ts';
import { joinSchema } from '../utils/zod_validation.ts';

const roomRouter = Router();

// Set by requireAuth in api/lib/auth.ts
function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
}

// Accepts an invite: moves the caller into the inviter's room.
roomRouter.post('/api/users/join', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const result = await joinSchema.safeParseAsync(req.body);
    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { room } = result.data;

    const host = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
    });
    if (!host) return res.status(404).json({ error: 'Invalid or expired invite link' });

    const me = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, room: true },
    });
    if (!me) return res.status(404).json({ error: 'Not found' });

    if (me.room === room) {
        return res.status(200).json({ room, alreadyJoined: true });
    }

    await prisma.user.update({ where: { id: me.id }, data: { room } });
    res.status(200).json({ room, alreadyJoined: false });
});

export { roomRouter };
