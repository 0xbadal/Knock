import { Router } from 'express';
import type { Request, Response } from 'express';
import { hashPassword, verifyPassword } from '../utils/password.ts';
import { signupSchema, loginSchema } from '../utils/zod_validation.ts';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import { createToken } from '../middleware/auth.ts';
import { v4 as uuidv4 } from 'uuid';

import db from '../utils/rooms.ts';

const authRouter = Router();

authRouter.post('/api/users/signup', async (req: Request, res: Response) => {
  try {
    const result = await signupSchema.safeParseAsync(req.body);
    if (!result.success) {
        const flat = z.flattenError(result.error);
        const fields: Record<string, string> = {};

        // Every field error, including confirm_password from the refine().
        for (const [key, messages] of Object.entries(flat.fieldErrors)) {
            if (messages?.[0]) fields[key] = messages[0];
        }

        return res.status(400).json({
            error: "Please check the required fields",
            fields,
            formErrors: flat.formErrors,
        });
    }

    const { username, email, password, } = result.data;

    // Check both unique columns up front so each error lands on its own field.
    const [emailOwner, usernameOwner] = await Promise.all([
      prisma.user.findUnique({ where: { email }, select: { id: true } }),
      prisma.user.findUnique({ where: { username }, select: { id: true } }),
    ]);

    const taken: Record<string, string> = {};
    if (emailOwner) taken.email = "Email already exists";
    if (usernameOwner) taken.username = "Username already exists";
    if (Object.keys(taken).length) {
      return res.status(409).json({ error: "Please check the required fields", fields: taken });
    }

    const hash = await hashPassword(password);
    const id = uuidv4();
    const roomId = db.getPersonalRoomId(id);

    await prisma.$transaction(async (tx) => {
      // The query must be awaited/returned, otherwise the transaction commits
      // before the insert runs and no user is created.
      await tx.user.create({
        data: {
          id,
          username,
          email,
          password: hash,
          number: `pending:${crypto.randomUUID()}`, // updated later on next git request
          avatar: null,
          createdAt: new Date(),
        },
      });
    });

    res.status(200).json({ message: 'success' });

  } catch (err) {
    // P2002 = unique-constraint violation, i.e. two signups raced for the same
    // email/username between the checks above and the insert.
    if (isUniqueViolation(err)) {
      const field = uniqueField(err);
      const message = field === "username" ? "Username already exists" : "Email already exists";
      return res.status(409).json(
        { error: "Please check the required fields", fields: { [field]: message } },
      );
    }

    // Unexpected failure: log server-side, return a generic message.
    console.error("signup failed:", err);
    return res.status(500).json(
      { error: "Something went wrong. Please try again." },
    );
  }
});

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "P2002"
  );
}

// P2002 tells us which constraint failed via `meta.target`; without this the
// message was always attached to the email field, even for a taken username.
function uniqueField(err: unknown): "email" | "username" {
  const meta = (err as { meta?: { target?: unknown } })?.meta;
  const target = Array.isArray(meta?.target) ? meta.target.join(",") : String(meta?.target ?? "");
  return target.includes("username") ? "username" : "email";
}

authRouter.post('/api/users/login', async (req: Request, res: Response) => {
  const result = await loginSchema.safeParseAsync(req.body);
  if (!result.success) {
    const flat = z.flattenError(result.error) as { fieldErrors: Record<string, string[]> }
    const fields: Record<string, string> = {};
    for (const [k, v] of Object.entries(flat.fieldErrors)) if (v?.[0]) fields[k] = v[0];
    return res.status(400).json({ error: "Please check the required fields", fields });
  }

  const { email, password } = result.data;
  const INVALID = "Invalid email or password";

  const dummyHash = hashPassword(crypto.randomUUID());
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true, password: true } });
  const ok = await verifyPassword(user?.password ?? (await dummyHash), password);
  if (!user || !ok) return res.status(401).json({ error: INVALID });

  const token = await createToken(user.id);
  res.setHeader("Set-Cookie", `token=${token}; HttpOnly; Path=/; Max-Age=604800; SameSite=Lax`);
  res.status(200).json({ message: 'success' });
});

authRouter.delete('/api/users/logout', async (req: Request, res: Response) => {
  res.setHeader("Set-Cookie", "token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
  res.status(200).json({ message: 'logged out' });
});

export { authRouter };
