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
        include: { roomMember: true }
    });
    console.log(user?.username)

    if (!user) return res.status(404).json({ error: "User not found" });

    res.status(200).json({
        username: user?.username,
        userId: user.id,
        email: user.email,
        avatar: user.avatar ?? "",
        timestamp: user.createdAt,
        hasConversations: user.roomMember.length > 0, // optional, for empty state
    });
});

dataRouter.get('/api/users/userContactInfo', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const contacts = await prisma.contacts.findMany({
        where: { userId },
        select: {
            userId: true,
            contactId: true,
            contactName: true,
            contact: {
                select: { username: true, number: true, avatar: true },
            },
        },
        orderBy: { createdAt: 'asc' },
    });

    return res.status(200).json(
        contacts.map(({ contactId, contactName, contact }) => ({
            contactId: contactId,
            contactUsername: contactName ?? contact.username,
            avatar: contact.avatar ?? "",
            number: contact.number,
        })),
    );
});

dataRouter.get('/api/users/userSidebarInfo', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { username: true },
    });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const contacts = await prisma.contacts.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        select: {
            contactId: true,
            contactName: true,
            contact: {
                select: { username: true, avatar: true },
            },
            room: {
                select: {
                    lastseq: true,
                    messages: {
                        orderBy: { seq: 'desc' },   // seq is unique per room and indexed
                        take: 1,
                        select: { text: true, createdAt: true, seq: true },
                    },
                },
            },
        },
    });

    const contactUserName = await prisma.user.findUnique({
        where: { id: contacts[0].contactId },
        select: { username: true },
    });
    if (!contactUserName) return res.status(404).json({ error: 'User not found' });

    return res.status(200).json({
        fromUser: user.username,
        contacts: contacts.map((c) => {
            const last = c.room.messages[0];
            return {
                contactId: c.contactId,
                toUsername: c.contactName ?? contactUserName,
                avatar: c.contact.avatar ?? "",
                lastMessage: last?.text ?? null,
                lastMessageAt: last?.createdAt ?? null,
            };
        }),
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

dataRouter.get('/api/conversations/:id/messages', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const { cursor, limit } = req.query;
    const cursorNum = cursor ? Number(cursor as string) : undefined;
    const limitNum = limit ? Number(limit as string) : undefined;

    const user = await prisma.message.findUnique({
        where: { id: userId },
        select: { roomId: true }
    });

    const roomId = user?.roomId;
    if (!roomId) return res.status(401).json({ error: 'No room associated' });

    // authorize first
    const membership = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId, userId } },
    });
    if (!membership) return res.status(403).json({ error: "Not a member" });

    const rows = await prisma.message.findMany({
        where: { roomId, ...(cursorNum ? { seq: { lt: cursorNum } } : {}) },
        orderBy: { seq: "desc" },          // fetch newest first...
        take: limitNum,
    });
    const messages = rows.reverse();      // ...then flip for display

    res.json({
        messages,
        nextCursor: rows.length === 50 ? rows[0].seq : null, // oldest in this page
    });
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
        select: { id: true },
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
            where: { id: userA.id },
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

export { dataRouter };
