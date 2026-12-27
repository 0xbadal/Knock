import { readFile } from "node:fs/promises";
import { Resend } from "resend";
import PasswordResetEmail from "@/components/emails/password-reset";

interface SendPasswordResetEmailInput {
  to: string;
  name: string;
  resetUrl: string;
  requestedAt: Date;
  device?: string;
}

let resendClient: Resend | null = null;

function getResend(): Resend {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey)
    throw new Error("RESEND_API_KEY is missing from environment variables");
  resendClient ??= new Resend(apiKey);
  return resendClient;
}

// Sends the reset link through Resend. Throws on a missing key or a Resend
// error so the caller can log it; the public endpoint still returns its
// generic response so account existence is not leaked.
export async function sendPasswordResetEmail({
  to,
  name,
  resetUrl,
  requestedAt,
  device,
}: SendPasswordResetEmailInput): Promise<string> {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from)
    throw new Error("EMAIL_FROM is missing from environment variables");

  const logo = await readFile(
    new URL("../../../public/kawaii-cat-logo.png", import.meta.url),
  ).catch(() => null);
  const contentId = "knock-logo@knock";
  const { data, error } = await getResend().emails.send({
    from,
    to: [to],
    subject: "Reset your Knock password",
    attachments: logo
      ? [{ filename: "knock.png", content: logo, contentId }]
      : undefined,
    react: (
      <PasswordResetEmail
        name={name}
        resetUrl={resetUrl}
        expiresIn="30 minutes"
        requestedAt={requestedAt}
        device={
          device && /^[a-zA-Z0-9 .()+_-]{1,64}$/.test(device)
            ? device
            : undefined
        }
        logoSrc={logo ? `cid:${contentId}` : undefined}
      />
    ),
  });

  if (error) {
    throw new Error(error.message ?? "Failed to send reset email");
  }
  return data?.id ?? "";
}
