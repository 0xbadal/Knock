"use client"

import { useState } from "react"
import { buildInviteLink, get_inviteLink, get_userdata, join_room, user_login, user_logout, user_signup } from "./users"
import { useRouter } from "next/navigation";

// The invite page parks its return path in `?next=` so an unauthenticated
// visitor can be sent back after logging in or signing up.
export function readNextPath(): string | null {
  if (typeof window === "undefined") return null;
  const next = new URLSearchParams(window.location.search).get("next");
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export function withNext(path: string): string {
  const next = readNextPath();
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}

// Where to send an unauthenticated API caller: /login, carrying the page they
// were on (or an already-parked ?next= from the invite flow).
function loginPathForCurrentPage(): string {
  const next = readNextPath() ?? window.location.pathname;
  if (!next || next === "/login") return "/login";
  return `/login?next=${encodeURIComponent(next)}`;
}

export function useSignup() {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleSignupSubmit(e: React.SubmitEvent<HTMLFormElement>, path: string) {
    e.preventDefault();
    try {
      const fd = new FormData(e.currentTarget);
      const data = {
        username: String(fd.get("username") ?? ""),
        email: String(fd.get("email") ?? ""),
        password: String(fd.get("password") ?? ""),
        confirm_password: String(fd.get("confirm_password") ?? ""),
      };
      setError(null);
      await user_signup(data);
      router.replace(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong, please try again!');
      if (import.meta.env.DEV) {
        console.error("Signup failed:", err);
      }
    }
  }

  return { error, handleSignupSubmit };
}

export function useLogin() {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleLoginSubmit(e: React.SubmitEvent<HTMLFormElement>, path: string) {
    e.preventDefault()
    try {
      const fd = new FormData(e.currentTarget)
      const data = {
        email: String(fd.get('email') ?? ""),
        password: String(fd.get("password")?? ""),
      }
      await user_login(data)
      router.replace(path)
      setError("")
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong, please try again!');
      if (import.meta.env.DEV) {
        console.error('Login failed:', error);
      }
    }
  }

  return { error, handleLoginSubmit };
}

export function useLogout() {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  async function handleLogoutSubmit(path: string) {
    try {
      await user_logout();
      router.replace(path)
      setError("")
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong, please try again!');
      if (import.meta.env.DEV) {
        console.error('Signup failed:', error);
      }
    }
  }

  return { error, handleLogoutSubmit };
}

export function useUserData() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  
  async function handleUserData() {
    try {
      const res = await get_userdata();

      if (res.status === 401) {
        setError("Session expired, please log in again");
        router.replace(loginPathForCurrentPage())
        return;
      }

      if (!res.ok) {
        setError(`Could not load account (HTTP ${res.status})`)
        return;
      }

      setError("");
      return res.data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (import.meta.env.DEV) {
        console.error('Fetching user data failed:', err);
      };
    }
  }
  return { error, handleUserData };
}

export function useUserLink() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  
  async function handleUserLink() {
    try {
      const res = await get_inviteLink();

      if (res.status === 401) {
        setError("Session expired, please log in again");
        router.replace(loginPathForCurrentPage())
        return;
      }

      if (!res.ok) {
        setError(`Could not load invite link (HTTP ${res.status})`)
        return;
      }

      setError("");
      return res.data?.room ? buildInviteLink(res.data.room) : undefined;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (import.meta.env.DEV) {
        console.error('Invite link failed:', err);
      };
    }
  }
  return { error, handleUserLink };
}

export function useJoinRoom() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  async function handleJoinRoom(room: string) {
    try {
      const res = await join_room(room);

      if (res.status === 401) {
        setError("Session expired, please log in again");
        router.replace(`/login?next=${encodeURIComponent(`/invite/${room}`)}`)
        return;
      }

      if (!res.ok) {
        setError(
          res.status === 404
            ? "This invite link is invalid or expired."
            : `Could not join the room (HTTP ${res.status})`
        );
        return;
      }

      setError("");
      return res.data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (import.meta.env.DEV) {
        console.error('Joining room failed:', err);
      };
    }
  }
  return { error, handleJoinRoom };
}
