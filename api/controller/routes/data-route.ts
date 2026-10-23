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
    console.log(userId);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { contacts: true, profile: true, messages: true },
    });

    if (!user) return res.status(404).json({ error: 'Not found' });

    const roomId = user.contacts && user.contacts.length > 0 
    ? user.contacts[0].roomId 
    : null;   

    res.status(200).json({
        username: user.username,
        userId: user.id,
        email: user.email,
        avatar: user.profile?.avatar ?? "",
        // The client needs this to know which room to `join` on the socket.
        room: roomId,
        messages: user.messages,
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
        select: { id: true, userId: true },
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

    // store the other user name that user wants to show only on his side
    await prisma.contacts.update({
        where: { id: userId },
        data: {
            userId: userA.id,
            contactId: userB.id,
            roomId: roomId,
            createdAt: new Date(),
            username: username, // tempory name that userA wants to see userA name on his side, only be seen by userA
        },
    });

    res.status(200).json({ status: true });
});

dataRouter.post('/api/users/userContactInfo', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    console.log(userId);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const user = await prisma.contacts.findUnique({
        where: { id: userId },
        include: { user: true, contact: true },
    });

    if (!user) return res.status(404).json({ error: 'Not found' });

    res.status(200).json({
        username: user.contact.contactName ?? user.contact.number,
        avatar: user.user.avatar ?? "",
        room: user.roomId,
        number: user.contact.number
    });
});

export { dataRouter };
