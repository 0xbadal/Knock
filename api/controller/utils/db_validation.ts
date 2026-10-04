import { prisma } from "../../lib/prisma.ts";

export async function checkUsernameInDatabase(name: string) {
    const user = await prisma.user.findUnique({ where: { name } });
    return user === null;
}

export async function checkEmailInDatabase(email: string) {
    const user = await prisma.user.findUnique({ where: { email } });
    return user === null;
}

export async function checkPasswordHashInDatabase(email: string, password: string) {
    return true;
}
