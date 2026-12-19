import { Router } from 'express';
import type { Request, Response } from 'express';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import { requireAuth } from '../middleware/auth.ts';
import {
    contactActionSchema,
    editContactSchema,
    reportUserSchema,
} from '../utils/zod_validation.ts';
import db from '@/api/controller/utils/rooms.ts';
import { sendToUser } from '@/api/webSockets/context.ts';

const contactActionsRouter = Router();

// Set by requireAuth in api/controller/middleware/auth.ts
function authUserId(req: Request): string | undefined {
    return (req as Request & { userId?: string }).userId;
}

type ContactTarget = {
    userId: string;
    contactId: string;
    roomId: string;
    username: string;
};

/**
 * Resolve `{ contactNumber }` from the request body to the other user and the
 * DM room the two share. Every action button in the contact drawer addresses
 * the contact by the number shown there, so this is the single place that
 * turns that number into ids and verifies the caller actually has the contact.
 *
 * Returns null after writing the error response, so handlers can `return`.
 */
async function resolveContact(req: Request, res: Response): Promise<ContactTarget | null> {
    const userId = authUserId(req);
    if (!userId) {
        res.status(401).json({ error: 'Not authenticated' });
        return null;
    }

    const parsed = await contactActionSchema.safeParseAsync(req.body);
    if (!parsed.success) {
        res.status(400).json(z.flattenError(parsed.error));
        return null;
    }

    const target = await prisma.user.findUnique({
        where: { number: parsed.data.contactNumber },
        select: { id: true, username: true },
    });
    if (!target) {
        res.status(404).json({ error: 'Contact not found' });
        return null;
    }
    if (target.id === userId) {
        res.status(400).json({ error: 'You cannot do this to yourself' });
        return null;
    }

    const contact = await prisma.contacts.findUnique({
        where: { userId_contactId: { userId, contactId: target.id } },
        select: { id: true },
    });
    if (!contact) {
        res.status(404).json({ error: 'Contact not found' });
        return null;
    }

    return {
        userId,
        contactId: target.id,
        roomId: db.getDirectRoomId(userId, target.id),
        username: target.username,
    };
}

/**
 * DELETE /api/users/clearchat
 *
 * Hides the conversation up to the room's current seq for the caller only. The
 * rows are not deleted, so the other participant keeps their history.
 */
contactActionsRouter.delete('/api/users/clearchat', requireAuth, async (req: Request, res: Response) => {
    try {
        const target = await resolveContact(req, res);
        if (!target) return;

        const room = await prisma.room.findUnique({
            where: { id: target.roomId },
            select: { lastseq: true },
        });
        const clearedUpToSeq = room?.lastseq ?? 0;

        await prisma.chatClear.upsert({
            where: { userId_roomId: { userId: target.userId, roomId: target.roomId } },
            create: {
                userId: target.userId,
                roomId: target.roomId,
                clearedUpToSeq,
            },
            update: { clearedUpToSeq },
        });

        return res.status(200).json({ cleared: true, clearedUpToSeq });
    } catch (err) {
        console.error('Clearing chat failed:', err);
        return res.status(500).json({ error: 'Could not clear this chat' });
    }
});

/**
 * POST /api/users/blockuser
 *
 * Records a block. Messaging is silenced in both directions while the row
 * exists (see handleMessage and the upload route).
 */
contactActionsRouter.post('/api/users/blockuser', requireAuth, async (req: Request, res: Response) => {
    try {
        const target = await resolveContact(req, res);
        if (!target) return;

        await prisma.block.upsert({
            where: {
                blockerId_blockedId: {
                    blockerId: target.userId,
                    blockedId: target.contactId,
                },
            },
            create: {
                blockerId: target.userId,
                blockedId: target.contactId,
            },
            update: {},
        });

        return res.status(200).json({ blocked: true });
    } catch (err) {
        console.error('Blocking user failed:', err);
        return res.status(500).json({ error: 'Could not block this contact' });
    }
});

/**
 * POST|DELETE /api/users/unblockuser
 *
 * Lifts the caller's own block. Only the row where the caller is the blocker is
 * removed; the other user's block (if any) stays in place. The unblocked user
 * is not notified: blocking/unblocking is not announced to the blocked side.
 */
async function handleUnblock(req: Request, res: Response) {
    try {
        const target = await resolveContact(req, res);
        if (!target) return;

        await prisma.block.deleteMany({
            where: { blockerId: target.userId, blockedId: target.contactId },
        });

        return res.status(200).json({ unblocked: true });
    } catch (err) {
        console.error('Unblocking user failed:', err);
        return res.status(500).json({ error: 'Could not unblock this contact' });
    }
}

contactActionsRouter.post('/api/users/unblockuser', requireAuth, handleUnblock);
contactActionsRouter.delete('/api/users/unblockuser', requireAuth, handleUnblock);

/**
 * DELETE /api/users/reportuser
 *
 * Stores a report against the contact. Repeated reports by the same user
 * refresh the existing row rather than inserting duplicates.
 */
contactActionsRouter.delete('/api/users/reportuser', requireAuth, async (req: Request, res: Response) => {
    try {
        const userId = authUserId(req);
        if (!userId) return res.status(401).json({ error: 'Not authenticated' });

        const parsed = await reportUserSchema.safeParseAsync(req.body);
        if (!parsed.success) {
            return res.status(400).json(z.flattenError(parsed.error));
        }

        const target = await prisma.user.findUnique({
            where: { number: parsed.data.contactNumber },
            select: { id: true },
        });
        if (!target) return res.status(404).json({ error: 'Contact not found' });
        if (target.id === userId) {
            return res.status(400).json({ error: 'You cannot report yourself' });
        }

        const contact = await prisma.contacts.findUnique({
            where: { userId_contactId: { userId, contactId: target.id } },
            select: { id: true },
        });
        if (!contact) return res.status(404).json({ error: 'Contact not found' });

        const roomId = db.getDirectRoomId(userId, target.id);
        const reason = parsed.data.reason ?? null;

        await prisma.report.upsert({
            where: {
                reporterId_reportedId: {
                    reporterId: userId,
                    reportedId: target.id,
                },
            },
            create: {
                reporterId: userId,
                reportedId: target.id,
                roomId,
                reason,
            },
            update: {
                roomId,
                reason,
                createdAt: new Date(),
            },
        });

        return res.status(200).json({ reported: true });
    } catch (err) {
        console.error('Reporting user failed:', err);
        return res.status(500).json({ error: 'Could not report this contact' });
    }
});

/**
 * DELETE /api/users/deletechat
 *
 * Removes the contact from the caller's list and hides the existing history
 * for them. The other user keeps both the contact and the messages.
 */
contactActionsRouter.delete('/api/users/deletechat', requireAuth, async (req: Request, res: Response) => {
    try {
        const target = await resolveContact(req, res);
        if (!target) return;

        const outcome = await prisma.$transaction(async (tx) => {
            const room = await tx.room.findUnique({
                where: { id: target.roomId },
                select: { lastseq: true },
            });
            const clearedUpToSeq = room?.lastseq ?? 0;

            const deleted = await tx.contacts.deleteMany({
                where: { userId: target.userId, contactId: target.contactId },
            });
            if (deleted.count === 0) return null;

            // Re-adding the contact later must not resurrect the old history.
            await tx.chatClear.upsert({
                where: { userId_roomId: { userId: target.userId, roomId: target.roomId } },
                create: {
                    userId: target.userId,
                    roomId: target.roomId,
                    clearedUpToSeq,
                },
                update: { clearedUpToSeq },
            });

            return { clearedUpToSeq };
        });

        if (!outcome) return res.status(404).json({ error: 'Contact not found' });

        // The caller's open chat page (and any other tabs they have open) must
        // drop the conversation immediately. The other participant is left
        // untouched: deleting is one-sided.
        sendToUser(target.userId, {
            type: 'contacts_changed',
            roomId: target.roomId,
            peerId: target.contactId,
        });

        return res.status(200).json({ deleted: true });
    } catch (err) {
        console.error('Deleting chat failed:', err);
        return res.status(500).json({ error: 'Could not delete this chat' });
    }
});

/**
 * PATCH /api/users/editContact
 *
 * Renames the contact for the caller only. The other user's account and the
 * phone number are never modified here.
 */
contactActionsRouter.patch('/api/users/editContact', requireAuth, async (req: Request, res: Response) => {
    try {
        const userId = authUserId(req);
        if (!userId) return res.status(401).json({ error: 'Not authenticated' });

        const parsed = await editContactSchema.safeParseAsync(req.body);
        if (!parsed.success) {
            return res.status(400).json(z.flattenError(parsed.error));
        }

        const target = await prisma.user.findUnique({
            where: { number: parsed.data.contactNumber },
            select: { id: true },
        });
        if (!target) return res.status(404).json({ error: 'Contact not found' });
        if (target.id === userId) {
            return res.status(400).json({ error: 'You cannot edit yourself here' });
        }

        const contactName = [parsed.data.firstName, parsed.data.lastName]
            .filter(Boolean)
            .join(' ');

        const updated = await prisma.contacts.updateMany({
            where: { userId, contactId: target.id },
            data: { contactName },
        });
        if (updated.count === 0) {
            return res.status(404).json({ error: 'Contact not found' });
        }

        return res.status(200).json({ editable: true });
    } catch (err) {
        console.error('Editing contact failed:', err);
        return res.status(500).json({ error: 'Could not save your changes' });
    }
});

export { contactActionsRouter };
