import { Router } from 'express';
import type { Request, Response } from 'express';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import { requireAuth } from '../middleware/auth.ts';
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

    const [contacts, blockedByMe, blockedMe] = await Promise.all([
        prisma.contacts.findMany({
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
        }),
        db.getBlockedByUser(userId),
        db.getUsersBlocking(userId),
    ]);

    return res.status(200).json(
        contacts.map(({ contactId, contactName, contact }) => ({
            contactId: contactId,
            username: contactName ?? contact.username,
            // Hide the profile photo of a contact who blocked the caller.
            // Never expose the reverse (`blockedMe`) flag to the caller.
            avatar: blockedMe.has(contactId) ? "" : (contact.avatar ?? ""),
            number: contact.number,
            blockedByMe: blockedByMe.has(contactId),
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

    const [contacts, blockedMe] = await Promise.all([
        prisma.contacts.findMany({
            where: { userId },
            select: {
                contactId: true,
                contactName: true,
                roomId: true,
                createdAt: true,
                contact: {
                    select: { username: true, avatar: true },
                },
                room: {
                    select: {
                        messages: {
                            orderBy: { seq: 'desc' },
                            take: 1,
                            select: { text: true, createdAt: true, seq: true },
                        },
                        media: {
                            orderBy: { seq: 'desc' },
                            take: 1,
                            select: { fileName: true, createdAt: true, seq: true },
                        },
                        members: {
                            where: { userId },
                            select: { lastReadSeq: true },
                        },
                        chatClears: {
                            where: { userId },
                            select: { clearedUpToSeq: true },
                        },
                    },
                },
            },
        }),
        db.getUsersBlocking(userId),
    ]);

    const rows = await Promise.all(contacts.map(async (c) => {
        const lastMessage = c.room.messages[0] ?? null;
        const lastMedia = c.room.media[0] ?? null;

        // Messages and media share the room's seq counter, so the newer row is
        // the one with the larger seq.
        let last: { text: string; createdAt: Date; seq: number } | null = null;
        if (lastMessage && lastMedia) {
            last = lastMessage.seq >= lastMedia.seq
                ? { text: lastMessage.text, createdAt: lastMessage.createdAt, seq: lastMessage.seq }
                : { text: lastMedia.fileName, createdAt: lastMedia.createdAt, seq: lastMedia.seq };
        } else if (lastMessage) {
            last = { text: lastMessage.text, createdAt: lastMessage.createdAt, seq: lastMessage.seq };
        } else if (lastMedia) {
            last = { text: lastMedia.fileName, createdAt: lastMedia.createdAt, seq: lastMedia.seq };
        }

        const readSeq = Math.max(
            c.room.members[0]?.lastReadSeq ?? 0,
            c.room.chatClears[0]?.clearedUpToSeq ?? 0,
        );
        const [unreadMessages, unreadMedia] = await Promise.all([
            prisma.message.count({
                where: {
                    roomId: c.roomId,
                    seq: { gt: readSeq },
                    fromId: { not: userId },
                },
            }),
            prisma.media.count({
                where: {
                    roomId: c.roomId,
                    seq: { gt: readSeq },
                    fromId: { not: userId },
                },
            }),
        ]);

        const lastAt = last?.createdAt ?? null;
        return {
            toUserId: c.contactId,
            toUsername: c.contactName ?? c.contact?.username ?? 'Unknown contact',
            toUserAvatar: blockedMe.has(c.contactId) ? "" : (c.contact?.avatar ?? ""),
            lastMessage: last?.text ?? "",
            lastMessageAt: lastAt ? lastAt.toISOString() : null,
            unreadCount: unreadMessages + unreadMedia,
            sortAt: (lastAt ?? c.createdAt).getTime(),
        };
    }));

    rows.sort((a, b) => b.sortAt - a.sortAt);

    return res.status(200).json({
        fromUsername: user.username,
        sidebarData: rows.map(({ sortAt, ...row }) => row),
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
