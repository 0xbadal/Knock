import { prisma } from "../lib/prisma";
import { v4 as uuidv4 } from 'uuid';

/**
 * 
 * @dev The query must be awaited/returned, otherwise the transaction commits 
 * before the insert runs and no user is created.
 */
export async function createUserInDatabase(
    username: string,
    email: string,
    hash: string,
): Promise<string> {
    const id = uuidv4();
    await prisma.$transaction(async (tx) => {
        await tx.user.create({
            data: {
                id,
                username,
                email,
                password: hash,
                // A placeholder keeps the unique `number` column satisfied
                // until the user proves ownership of a real number.
                number: `pending:${crypto.randomUUID()}`,
                avatar: null,
                createdAt: new Date(),
            },
        });
    });
    return id;
}

export async function getUserDataFromDatabase(userId: string) {
    return await prisma.user.findUnique({
        where: { id: userId },
        select: { email: true, username: true, number: true }
    });
}

export async function getUserDataFromEmail(email: string) {
    return await prisma.user.findUnique({
        where: { email },
        select: { id: true, email: true, username: true, number: true }
    });
}

export async function checkUserExistInDatabase(email: string) {
    return await prisma.user.findUnique({
        where: { email: email },
    });
}

export async function isNumberTakenByAnotherUser(number: string, userId: string): Promise<boolean> {
    const owner = await prisma.user.findUnique({
        where: { number },
        select: { id: true },
    });
    return Boolean(owner && owner.id !== userId);
}

export async function setUserNumber(number: string, userId: string) {
    return prisma.user.update({
        where: { id: userId },
        data: { number },
    });
}

export async function AddUserNumberInDatabase(number: string, userId: string, email: string) {
    await prisma.user.update({
        where: {
            id: userId,
            email: email
        },
        data: {
            number: number
        },
    });
}
