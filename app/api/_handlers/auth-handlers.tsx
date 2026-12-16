"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation";
import {
  google_auth_signup,
  user_login,
  user_logout,
  user_otp_send,
  user_otp_status,
  user_otp_verify,
  user_signup,
} from "@/app/api/_lib/nodejs/authontication"
import { join_room } from '@/app/api/_lib/nodejs/data'
import type { FieldErrors } from "@/components/types/interfaces"

// The invite page parks its return path in `?next=` so an unauthenticated
// visitor can be sent back after logging in or signing up.
//  A open-redirect guard
export function readNextPath(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null;
  if (next.includes("\\") || /[\u0000-\u001f]/.test(next)) return null;
  return next;
}

export function withNext(path: string): string {
  const next = readNextPath();
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}

export function useSignup() {
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSignupSubmit(
    e: React.SubmitEvent<HTMLFormElement>,
    path: string
  ) {
    e.preventDefault();
    setError(null);
    setFieldErrors(null);
    setLoading(true);
    try {
      const fd = new FormData(e.currentTarget);
      const data = {
        username: String(fd.get("username") ?? ""),
        email: String(fd.get("email") ?? ""),
        password: String(fd.get("password") ?? ""),
        confirm_password: String(fd.get("confirm_password") ?? ""),
      };
      const res = await user_signup(data);

      if (!res.ok) {
        setError(res.error ?? "Signup failed. Please try again.");
        setFieldErrors(res.fieldErrors ?? null);
        return;
      }

      router.replace(path);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Something went wrong, please try again!'
      );
      if (process.env.NODE_ENV !== "production") {
        console.error("Signup failed:", err);
      }
    } finally {
      setLoading(false);
    }
  }

  return { error, fieldErrors, loading, handleSignupSubmit };
}

export function useLogin() {
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLoginSubmit(
    e: React.SubmitEvent<HTMLFormElement>,
    path: string
  ) {
    e.preventDefault();
    setError(null);
    setFieldErrors(null);
    setLoading(true);

    try {
      const fd = new FormData(e.currentTarget);
      const data = {
        email: String(fd.get("email") ?? ""),
        password: String(fd.get("password") ?? ""),
      };

      const res = await user_login(data);

      if (!res.ok) {
        // An unverified signup is not a bad password: the server has just
        // issued a pending token, so send the user to finish phone verification.
        if (res.code === "PHONE_UNVERIFIED") {
          router.replace(withNext("/otp"));
          return;
        }

        // Login is a public route, a 401 here means a bad email/password, not
        // a dead session (that only applies to authenticated endpoints).
        setError(res.error ?? "Invalid email or password.");
        setFieldErrors(res.fieldErrors ?? null);
        return;
      }

      // Success
      router.replace(path);
    } catch (err) {
      // Network / runtime error (fetch threw, etc.)
      setError(
        err instanceof Error ? err.message : "Something went wrong, please try again!"
      );
      if (process.env.NODE_ENV !== "production") {
        console.error("Login failed:", err);
      }
    } finally {
      setLoading(false);
    }
  }

    async function handleLoginWithGoogle(
    path: string,
    tokenId: string
  ) {
    setError(null);
    setFieldErrors(null);
    setLoading(true);

    try {
      const res = await google_auth_signup(tokenId);

      if (!res.ok) {
        // An unverified signup is not a bad password: the server has just
        // issued a pending token, so send the user to finish phone verification.
        if (res.code === "PHONE_UNVERIFIED") {
          router.replace(withNext("/otp"));
          return;
        }

        // Login is a public route, a 401 here means a bad email/password, not
        // a dead session (that only applies to authenticated endpoints).
        setError(res.error ?? "Invalid email or password.");
        setFieldErrors(res.fieldErrors ?? null);
        return;
      }

      // Success
      router.replace(path);
    } catch (err) {
      // Network / runtime error (fetch threw, etc.)
      setError(
        err instanceof Error ? err.message : "Something went wrong, please try again!"
      );
      if (process.env.NODE_ENV !== "production") {
        console.error("Login failed:", err);
      }
    } finally {
      setLoading(false);
    }
  }
  
  return { error, fieldErrors, loading, handleLoginSubmit, handleLoginWithGoogle };
}

export function usePhoneVerification() {
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "ready" | "unauthenticated">("loading");
  const [account, setAccount] = useState<{ email?: string; username?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors | null>(null);
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);

  // Ask the server which signup is waiting. A visitor who never signed up (or
  // whose 15-minute pending token expired) gets the "log in again" state.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        if (cancelled) return;
        const res = await user_otp_status();

        if (!res.ok) {
          setStatus("unauthenticated");
          if (res.error) setError(res.error);
          return;
        }

        setAccount(res.data ?? null);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setStatus("unauthenticated");
        setError(
          err instanceof Error ? err.message : "Could not load your verification session."
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Server pre-check before Firebase sends the SMS.
  async function sendCode(number: string): Promise<boolean> {
    setError(null);
    setFieldErrors(null);
    setSending(true);

    try {
      const res = await user_otp_send(number);
      if (!res.ok) {
        setError(res.error ?? "Could not send the verification code.");
        setFieldErrors(res.fieldErrors ?? null);
        return false;
      }
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send the verification code."
      );
      return false;
    } finally {
      setSending(false);
    }
  }

  // Exchange the Firebase phone ID token for our own session cookie.
  async function verifyCode(idToken: string, nextPath: string): Promise<boolean> {
    setError(null);
    setFieldErrors(null);
    setVerifying(true);

    try {
      const res = await user_otp_verify(idToken);
      if (!res.ok) {
        setError(res.error ?? "Could not verify the code.");
        setFieldErrors(res.fieldErrors ?? null);
        return false;
      }

      router.replace(nextPath);
      return true;
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not verify the code."
      );
      return false;
    } finally {
      setVerifying(false);
    }
  }

  return {
    status,
    account,
    error,
    setError,
    fieldErrors,
    sending,
    verifying,
    sendCode,
    verifyCode,
  };
}

export function useLogout() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleLogoutSubmit(
    path: string
  ) {
    setLoading(true);
    setError(null);
    try {

      const res = await user_logout();

      if (!res.ok) {
        // Logout is public and always clears the cookie; a 401 can only come
        // from a proxy in front of it, so treat it as a dead session.
        if (res.status === 401) {
          setError("Session expired, please log in again");
          router.replace('/login');
          return;
        }
        setError(res.error ?? "Could not log out. Please try again.");
        return;
      }

      // Success
      router.replace(path)
      return true;
    } catch (err) {
      // Network / runtime error (fetch threw, etc.)
      setError(
        err instanceof Error ? err.message : 'Something went wrong, please try again!'
      );
      if (process.env.NODE_ENV !== "production") {
        console.error('Logout failed:', err);
      }
    } finally {
      setLoading(false)
    }
  }

  return { error, loading, handleLogoutSubmit };
}

export function useJoinRoom() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleJoinRoom(room: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await join_room(room);
      if (res.status === 401) {
        setError("Session expired, please log in again");
        router.replace(`/login?next=${encodeURIComponent(`/invite/${room}`)}`)
        return;
      }

      if (!res.ok) {
        // An invalid/expired invite is a 404, not a dead session, surface it
        // instead of bouncing the user to the login page.
        setError(res.error ?? "Could not join this room. Please try again.");
        return;
      }

      return res.data;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong, please try again!");
      if (process.env.NODE_ENV !== "production") {
        console.error('Joining room failed:', err);
      };
    } finally {
      setLoading(false);
    }
  }
  return { error, loading, handleJoinRoom };
}
