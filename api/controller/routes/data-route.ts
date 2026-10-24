import { Router } from 'express';
import type { Request, Response } from 'express';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import { requireAuth } from '../../lib/auth.ts';
import { contactSchema, numberExistSchema } from '../utils/zod_validation.ts';
import { checkNumberInDatabase } from '@/api/controller/utils/db_validation.ts';
import db from '@/api/controller/utils/rooms.ts'

const dataRouter = Router();

// Set by requireAuth in api/lib/auth.ts
function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
}

dataRouter.get('/api/users/userdata', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
            profile: true,
            contacts: { select: { roomId: true }, take: 1 },
            groupMembers: { select: { roomId: true }, take: 1 },
        },
    });

    if (!user) return res.status(404).json({ error: 'Not found' });

    // The client needs one room to `join` on the socket. Prefer the explicitly
    // assigned room, then a DM contact, then a group the user was invited to —
    // otherwise a user who joined via an invite link would look room-less.
    const roomId =
        user.room ??
        user.contacts[0]?.roomId ??
        user.groupMembers[0]?.roomId ??
        null;

    // Only this room's messages belong in the chat history. Returning
    // `user.messages` leaked every message the user ever sent across rooms.
    const messages = roomId
        ? await prisma.message.findMany({
            where: { roomId },
            orderBy: { seq: 'desc' },
            take: 50,
        })
        : [];

    res.status(200).json({
        username: user.username,
        userId: user.id,
        email: user.email,
        avatar: user.profile?.avatar ?? "",
        room: roomId,
        messages: messages.reverse().map((m) => ({
            id: m.id,
            roomId: m.roomId,
            fromId: m.fromId,
            text: m.text,
            seq: m.seq,
            createdAt: m.createdAt.toISOString(),
        })),
    });
});

dataRouter.post('/api/users/number', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const result = await numberExistSchema.safeParseAsync(req.body);
    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { number } = req.body;
    try {
        const exist = await checkNumberInDatabase(number);
        return res.status(200).json({ exist });
    } catch {
        return res.status(500).json({ error: 'Internal server error' });
    }
});

dataRouter.post('/api/users/addContact', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const result = await contactSchema.safeParseAsync(req.body);
    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { firstName, lastName, number } = req.body;
    const username = firstName + lastName;

    const valid = await checkNumberInDatabase(number);
    if (!valid) return res.status(404).json({ error: 'Not found' });

    // Current user data
    const userA = await prisma.user.findUnique({
        where: { id: userId },
        select: { id: true },
    });
    if (!userA) return res.status(404).json({ error: 'Not found' });

    // other user data that user is going to add it in contacts
    const userB = await prisma.user.findUnique({
        where: { number: number },
        include: { profile: true },
    });
    if (!userB) return res.status(404).json({ error: 'Not found' });

    // DM rooms are keyed by User.id (the JWT subject), matching /join and
    // isUserInRoom, not the public User.userId.
    const roomId = db.getDirectRoomId(userA.id, userB.id);

    // The contact row and the DM room did not exist yet, so upsert both. The
    // Room row must exist first because Contacts.roomId is a foreign key.
    await prisma.$transaction([
        prisma.room.upsert({
            where: { id: roomId },
            create: { id: roomId },
            update: {},
        }),
        // Both participants need the DM as their active room.
        prisma.user.update({ where: { id: userA.id }, data: { room: roomId } }),
        prisma.user.update({ where: { id: userB.id }, data: { room: roomId } }),
        // `contactName` is the name only this user sees for the other side.
        prisma.contacts.upsert({
            where: { userId: userA.id },
            create: {
                userId: userA.id,
                contactId: userB.id,
                roomId,
                contactName: username,
            },
            update: {
                contactId: userB.id,
                roomId,
                contactName: username,
            },
        }),
    ]);

    res.status(200).json({ status: true });
});

// GET to match the client (`get_userContactInfo`) and the Next proxy route.
dataRouter.get('/api/users/userContactInfo', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    // `userId` is the unique owner key on Contacts, not the row id.
    const contact = await prisma.contacts.findUnique({
        where: { userId },
        include: {
            contact: { include: { profile: true } },
        },
    });

    if (!contact) return res.status(404).json({ error: 'Not found' });

    res.status(200).json({
        username: contact.contactName ?? contact.contact.username ?? contact.contact.number,
        avatar: contact.contact.profile?.avatar ?? "",
        room: contact.roomId,
        number: contact.contact.number,
    });
});

export { dataRouter };
