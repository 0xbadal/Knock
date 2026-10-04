import { Router } from 'express';
import type { Request, Response } from 'express';
import { prisma } from '../../lib/prisma.ts';

const dataRouter = Router();

dataRouter.get('/api/users/userdata', async (req: Request, res: Response) => {
    const userId = (req as any).userId;

    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { profile: true, messages: { orderBy: { time: 'desc' } } },
    });
    if (!user) return res.status(404).json({ error: 'Not found' });

    res.status(200).json(user);
});

export { dataRouter };
