import { Router } from 'express';
import type { Request, Response } from 'express';
import { hashPassword, verifyPassword } from '../utils/password.ts';
import {
  signupSchema,
  loginSchema,
  phoneNumberSchema,
  otpVerifySchema,
} from '../utils/zod_validation.ts';
import * as z from "zod";
import { prisma } from '../../lib/prisma.ts';
import {
  createToken,
  createPendingToken,
  pendingCookie,
  sessionCookie,
  clearPendingCookie,
  clearSessionCookie,
  requirePendingAuth,
  pendingUserId,
  verifyFirebaseIdToken,
} from '../middleware/auth.ts';
import {
  checkUserExistInDatabase,
  createUserInDatabase,
  getUserDataFromDatabase,
  getUserDataFromEmail,
  isNumberTakenByAnotherUser,
  setUserNumber,
} from '@/api/db/auth-db.ts';
import { adminAuth } from '@/api/firebase-admin.ts';
import { v4 as uuidv4 } from 'uuid';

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
    const userId = await createUserInDatabase(username, email, hash);

    // Signup deliberately does not create a session: the account stays
    // unusable until the phone number is verified. The pending token is the
    // only credential the OTP endpoints accept, and it expires in 15 minutes.
    const pending = await createPendingToken(userId);
    res.setHeader("Set-Cookie", pendingCookie(pending));

    res.status(200).json({ message: 'success', next: '/otp' });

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
  const user = await prisma.user.findUnique({
    where: { email: email },
    select: { id: true, password: true, number: true },
  });
  const ok = await verifyPassword(user?.password ?? (await dummyHash), password);
  if (!user || !ok) return res.status(401).json({ error: INVALID });

  // A correct password is enough to resume an unfinished signup, but not
  // enough to get a session while the phone number is still unverified.
  if (user.number.startsWith("pending:")) {
    const pending = await createPendingToken(user.id);
    res.setHeader("Set-Cookie", pendingCookie(pending));
    return res.status(403).json({
      error: "Please verify your phone number to continue.",
      code: "PHONE_UNVERIFIED",
    });
  }

  const token = await createToken(user.id);
  res.setHeader("Set-Cookie", sessionCookie(token));
  res.status(200).json({ message: 'success' });
});

authRouter.post('/api/users/googleAuthSignup', async (req: Request, res: Response) => {
  const idToken = req.headers.authorization?.replace(/^Bearer\s+/i, "").trim();
  if (!idToken) return res.status(401).json({ error: 'Missing Google credential' });

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(idToken);
  } catch (err) {
    console.error('Google ID token verification failed:', err);
    return res.status(401).json({ error: 'Invalid Google credential' });
  }

  // Only a *verified Google* sign-in may be mapped onto an account. Without
  // both checks, any Firebase ID token minted for this project (email/password,
  // anonymous, custom) could be replayed with an arbitrary email claim.
  const firebase = decoded.firebase as { sign_in_provider?: string } | undefined;
  if (
    firebase?.sign_in_provider !== 'google.com' ||
    decoded.email_verified !== true ||
    !decoded.email
  ) {
    return res.status(403).json({ error: 'Not a verified Google sign-in' });
  }

  const exist = await checkUserExistInDatabase(decoded.email);
  if (!exist) {
    // First Google sign-in: create the account with a temporary username the
    // user can change later. `number` starts as `pending:<uuid>`, so the phone
    // verification gate below still applies to Google users.
    const tempUsername = `user_${uuidv4().replace(/-/g, "").slice(0, 20)}`;
    try {
      await createUserInDatabase(tempUsername, decoded.email, "");
    } catch (err) {
      // Lost a race with another request that created the same email first.
      if (!isUniqueViolation(err)) throw err;
    }
  }

  // A correct Google credential is enough to resume an unfinished signup, but
  // not enough to get a session while the phone number is still unverified.
  const user = await getUserDataFromEmail(decoded.email);
  if (!user) return res.status(401).json({ error: 'Invalid account' });

  if (user.number.startsWith("pending:")) {
    const pending = await createPendingToken(user.id);
    res.setHeader("Set-Cookie", pendingCookie(pending));
    return res.status(403).json({
      error: "Please verify your phone number to continue.",
      code: "PHONE_UNVERIFIED",
    });
  }

  // if account already exist, just simple user login
  const token = await createToken(user.id);
  res.setHeader("Set-Cookie", [sessionCookie(token), clearPendingCookie()]);
  return res.status(200).json({ message: 'success' });
});

// Tells the /otp page which account is being verified. This is also the guard
// that stops a visitor from opening /otp without a signup/login session.
authRouter.get('/api/users/otp/status', requirePendingAuth, async (req: Request, res: Response) => {
  const userId = pendingUserId(req);
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const user = await getUserDataFromDatabase(userId);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });

  if (!user.number.startsWith('pending:')) {
    res.setHeader('Set-Cookie', clearPendingCookie());
    return res.status(409).json({
      error: 'This account is already verified. Please log in.',
      code: 'ALREADY_VERIFIED',
    });
  }

  return res.status(200).json({ email: user.email, username: user.username });
});

// Pre-flight check before Firebase sends the SMS: the caller must still own a
// pending signup, and the number must not belong to somebody else.
authRouter.post('/api/users/otp/send', requirePendingAuth, async (req: Request, res: Response) => {
  const userId = pendingUserId(req);
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const result = await phoneNumberSchema.safeParseAsync(req.body);
  if (!result.success) {
    const flat = z.flattenError(result.error);
    const fields: Record<string, string> = {};
    for (const [key, messages] of Object.entries(flat.fieldErrors)) {
      if (messages?.[0]) fields[key] = messages[0];
    }
    return res.status(400).json({ error: 'Enter a valid phone number.', fields });
  }

  const { number } = result.data;

  const user = await getUserDataFromDatabase(userId);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });

  if (!user.number.startsWith('pending:')) {
    res.setHeader('Set-Cookie', clearPendingCookie());
    return res.status(409).json({
      error: 'This account is already verified.',
      code: 'ALREADY_VERIFIED',
    });
  }

  if (await isNumberTakenByAnotherUser(number, userId)) {
    return res.status(409).json({
      error: 'This phone number is already linked to another account.',
      fields: { number: 'This phone number is already linked to another account.' },
    });
  }

  return res.status(200).json({ message: 'success' });
});

// The real gate. Firebase confirms the SMS code client-side and hands back an
// ID token; this endpoint verifies that token's signature, issuer, audience and
// phone-provider claim before writing the number and issuing a session.
authRouter.post('/api/users/otp/verify', requirePendingAuth, async (req: Request, res: Response) => {
  const userId = pendingUserId(req);
  if (!userId) return res.status(401).json({ error: 'Not authenticated' });

  const result = await otpVerifySchema.safeParseAsync(req.body);
  if (!result.success) {
    return res.status(400).json({ error: 'Invalid verification request.' });
  }

  let payload;
  try {
    payload = await verifyFirebaseIdToken(result.data.idToken);
  } catch (err) {
    console.error('Firebase ID token verification failed:', err);
    return res.status(401).json({ error: 'Could not verify that code. Please request a new one.' });
  }

  const firebase = payload.firebase as { sign_in_provider?: string } | undefined;
  const phone = typeof payload.phone_number === 'string' ? payload.phone_number : '';

  // A Google/email token can also carry a phone_number claim, so require the
  // token to prove that the phone provider actually performed the sign-in.
  if (!phone || firebase?.sign_in_provider !== 'phone') {
    return res.status(400).json({ error: 'That verification token is not for a phone number.' });
  }

  const phoneResult = phoneNumberSchema.safeParse({ number: phone });
  if (!phoneResult.success) {
    return res.status(400).json({ error: 'The verified phone number is invalid.' });
  }
  const number = phoneResult.data.number;

  const user = await getUserDataFromDatabase(userId);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });

  if (!user.number.startsWith('pending:')) {
    res.setHeader('Set-Cookie', clearPendingCookie());
    return res.status(409).json({
      error: 'This account is already verified.',
      code: 'ALREADY_VERIFIED',
    });
  }

  if (await isNumberTakenByAnotherUser(number, userId)) {
    return res.status(409).json({
      error: 'This phone number is already linked to another account.',
      fields: { number: 'This phone number is already linked to another account.' },
    });
  }

  try {
    await setUserNumber(number, userId);
  } catch (err) {
    // Lost a race with another account claiming the same number.
    if (isUniqueViolation(err)) {
      return res.status(409).json({
        error: 'This phone number is already linked to another account.',
        fields: { number: 'This phone number is already linked to another account.' },
      });
    }
    throw err;
  }

  const token = await createToken(userId);
  res.setHeader('Set-Cookie', [sessionCookie(token), clearPendingCookie()]);
  return res.status(200).json({ message: 'success' });
});

authRouter.delete('/api/users/logout', async (_req: Request, res: Response) => {
  res.setHeader("Set-Cookie", [clearSessionCookie(), clearPendingCookie()]);
  res.status(200).json({ message: 'logged out' });
});

export { authRouter };
