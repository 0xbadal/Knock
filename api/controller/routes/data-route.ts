import { Router } from 'express';
import type { Request, Response } from 'express';
import { randomBytes } from 'node:crypto';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import { requireAuth } from '../../lib/auth.ts';
import { joinSchema } from '../utils/zod_validation.ts';

const dataRouter = Router();

// Set by requireAuth in api/lib/auth.ts
function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
}

// Accounts created before the `room` column existed still hold the default
// "" — mint an id on first use and persist it so it stays stable.
async function ensureRoom(user: { id: string; room: string }): Promise<string> {
    if (user.room) return user.room;
    const room = randomBytes(16).toString('hex');
    await prisma.user.update({ where: { id: user.id }, data: { room } });
    return room;
}

dataRouter.get('/api/users/userdata', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true, messages: true },
    });

    if (!user) return res.status(404).json({ error: 'Not found' });

    const room = await ensureRoom(user);

    res.status(200).json({
        username: user.name,
        room,
        email: user.email,
        avatar: user.profile?.avatar ?? "",
        messages: user.messages,
    });
});

// Room id used to build the sharable invite URL on the client, so the link
// always points at whatever origin the app is actually served from.
dataRouter.get('/api/users/link', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, room: true },
    });

    if (!user) return res.status(404).json({ error: 'Not found' });

    const room = await ensureRoom(user);
    res.status(200).json({ room });
});

// Accepts an invite: moves the caller into the inviter's room.
dataRouter.post('/api/users/join', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const result = await joinSchema.safeParseAsync(req.body);
    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { room } = result.data;

    const host = await prisma.user.findFirst({
        where: { room },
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

export { dataRouter };
