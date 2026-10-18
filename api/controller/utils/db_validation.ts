import { prisma } from "../../lib/prisma.ts";
import { verifyPassword } from "./password.ts";

export async function checkEmailInDatabase(email: string) {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, password: true } });
    return user;
}

export async function checkPasswordHashInDatabase(email: string, password: string) {
    const user = await prisma.user.findUnique({ where: { email }, select: { id: true, password: true } });
    if (!user) return false;
    const ok = await verifyPassword(user?.password, password);
    if (!ok) return false;
    return true;
}

export async function checkNumberInDatabase(userid: string, num: string) {
    const host = await prisma.user.findMany({
        where: { id: userid, number: num },
        select: { number: true },
    });
    return host.length > 0;
}
