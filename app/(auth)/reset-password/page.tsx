import { Suspense } from "react";
import ResetPasswordClient from "./reset-password-client";

export const metadata = { title: "Reset password | Knock" };

type Props = {
  searchParams: Promise<{ token?: string | string[] }>;
};

async function ResetPassword({ searchParams }: Props) {
  const { token } = await searchParams;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) {
    return <ResetPasswordClient token="" />;
  }

  let status: number;
  try {
    const response = await fetch(
      new URL("/api/users/validateResetLink", process.env.EXPRESS_URL),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      },
    );
    status = response.status;
  } catch {
    return <ResetPasswordClient token={null} />;
  }
  if (status === 204) return <ResetPasswordClient token={token} />;
  if (status === 400) return <ResetPasswordClient token="" />;
  return <ResetPasswordClient token={null} />;
}

export default function ResetPasswordPage(props: Props) {
  return (
    <Suspense
      fallback={
        <p role="status" className="grid min-h-dvh place-items-center">
          Checking reset link…
        </p>
      }
    >
      <ResetPassword {...props} />
    </Suspense>
  );
}
