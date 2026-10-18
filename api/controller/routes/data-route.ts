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
        include: { profile: true, messages: true },
    });

    if (!user) return res.status(404).json({ error: 'Not found' });

    res.status(200).json({
        username: user.name,
        userId: user.userId,
        email: user.email,
        avatar: user.profile?.avatar ?? "",
        // The client needs this to know which room to `join` on the socket.
        room: user.room,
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

    const room = user.room;
    res.status(200).json({ room });
});

dataRouter.post('/api/users/number', requireAuth, async (req: Request, res: Response) => {
    const userId = authUserId(req);
    if (!userId) return res.status(401).json({ error: 'Not authenticated' });

    const result = await numberExistSchema.safeParseAsync(req.body);
    if (!result.success) {
        return res.status(400).json(z.flattenError(result.error));
    }

    const { number } = req.body;

    const exist = await checkNumberInDatabase(userId, number);
    if (!exist) return res.status(404).json({ status: false });

    res.status(200).json({ status: true });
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

    const valid = await checkNumberInDatabase(userId, number);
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

    const roomId = db.getDirectRoomId(userA.userId, userB.userId);

    // store the other user name that user wants to show only on his side
    await prisma.contacts.update({
        where: { id: userId },
        data: {
            roomId: roomId,
            username: username,
            avatar: userB.profile?.avatar ?? "",
            userId: userB.userId,
            number: userB.number,
            createdAt: Date.now.toString(),
        },
    });

    res.status(200).json({ status: true });
});

dataRouter.post('/api/users/userContactInfo', requireAuth, async (req: Request, res: Response) => {


});


export { dataRouter };
