import { Router } from 'express';
import type { Request, Response } from 'express';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import { requireAuth } from '../middleware/auth.ts';
import { joinSchema } from '../utils/zod_validation.ts';
import { generateInviteToken } from '../utils/invites.ts';
import { v4 as uuidv4 } from 'uuid';
import db from '@/api/controller/utils/rooms.ts'
import { sendToUser } from '@/api/webSockets/context.ts'

const roomRouter = Router();

// Set by requireAuth in api/lib/auth.ts
function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
}

// unguessable token (e.g., 256-bit) is used to build the sharable invite URL on the client, 
// so the link always points at whatever origin the app is actually served from.
roomRouter.get('/api/users/link', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    // Reuse the caller's live invite instead of inserting a new row per call.
    const existing = await prisma.invite.findFirst({
        where: { inviterId: userId, usedAt: null, expiresAt: { gt: new Date() } },
        orderBy: { createdAt: 'desc' },
        select: { token: true, inviterId: true },
    });
    if (existing) {
        return res.status(200).json({
            data: { token: existing.token, invitedId: existing.inviterId },
            message: 'success',
        });
    }

    const token = await generateInviteToken();
    if (!token) return res.status(404).json({ error: 'Failed to generate token' });

    const outcome = await prisma.$transaction(async (tx) => {

        const user = await tx.user.findUnique({
            where: { id: userId },
            select: { username: true, id: true },
        });
        if (!user) return null;

        const now = Date.now();
        const oneDayInMs = 24 * 60 * 60 * 1000;
        const futureExpiry = new Date(now + oneDayInMs);

        // update the invite link in databse
        const inviter = await tx.invite.create({
            data: {
                id: uuidv4(),
                token: token,
                inviterId: user.id,
                joinerId: null,
                createdAt: new Date(),
                expiresAt: futureExpiry,
                usedAt: null,
            }
        });
        if (!inviter) return null;
        return { token: inviter.token, inviterId: inviter.inviterId };
    });
    if (!outcome) return res.status(410).json({ error: 'Invalid link' });

    res.status(200).json({
        data: {
            token: outcome.token,
            invitedId: outcome.inviterId,
        }, message: 'success'
    });
});

// Accepts an invite: moves the caller into the inviter's room.
roomRouter.post('/api/users/join', requireAuth, async (req, res) => {
    const joinerId = authUserId(req);         // User.id from JWT
    if (!joinerId) return res.status(401).json({ error: 'Not authenticated' });

    const parsed = await joinSchema.safeParseAsync(req.body); // { token }
    if (!parsed.success) return res.status(400).json(z.flattenError(parsed.error));

    const now = new Date();
    const outcome = await prisma.$transaction(async (tx) => {
        // Atomically claim: single-use + unexpired
        const claimed = await tx.invite.updateMany({
            where: { token: parsed.data.token, usedAt: null, expiresAt: { gt: now } },
            data: { usedAt: now, joinerId: joinerId },
        });
        if (claimed.count !== 1) return null;

        const invite = await tx.invite.findUnique({
            where: { token: parsed.data.token },
            select: { inviterId: true },
        });
        if (!invite) return null;

        // inviterId references User.id (the JWT subject), not User.userId
        const inviter = await tx.user.findUnique({
            where: { id: invite.inviterId },
            select: { id: true , username: true },
        });
        if (!inviter) return null;

        const roomId = db.getDirectRoomId(inviter.id, joinerId);

        // 1. Room row (FK target for Message/RoomMember/Contacts)
        await tx.room.upsert({
            where: { id: roomId },
            create: { id: roomId },
            update: {},
        });

        // 2. Membership for BOTH sides — this is the authoritative record.
        await tx.roomMember.createMany({
            data: [
                { roomId, userId: inviter.id },
                { roomId, userId: joinerId },
            ],
            skipDuplicates: true,
        });

        // 3. Optional: make them appear in each other's contact list.
        const joiner = await tx.user.findUnique({
            where: { id: joinerId },
            select: { username: true },
        });

        await tx.contacts.createMany({
            data: [
                { userId: joinerId, contactId: inviter.id, roomId, contactName: inviter.username },
                { userId: inviter.id, contactId: joinerId, roomId, contactName: joiner?.username ?? null },
            ],
            skipDuplicates: true,
        });

        return { roomId, inviterId: inviter.id };
    });

    if (!outcome) return res.status(410).json({ error: 'Invalid or expired invite' });

    // Both sides' open chat pages now have a new contact/conversation entry.
    sendToUser(outcome.inviterId, {
        type: 'contacts_changed',
        roomId: outcome.roomId,
        peerId: joinerId,
    });
    sendToUser(joinerId, {
        type: 'contacts_changed',
        roomId: outcome.roomId,
        peerId: outcome.inviterId,
    });

    // The joiner's active room is persisted above; do not hand its id back.
    return res.json({ joined: true, alreadyJoined: false });
});

export { roomRouter };
