"use client"

import { useState } from "react"
import { get_userdata, user_login, user_signup } from "./users"
import { useRouter } from "next/navigation";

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
      router.push(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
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
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (import.meta.env.DEV) {
        console.error('Signup failed:', error);
      }
    }
  }

  return { error, handleLoginSubmit };
}

export function useUserData() {
  const [error, setError] = useState<string | null>(null);
  
  async function handleUserData() {
    try {
      const data = await get_userdata();
      setError("");
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      if (import.meta.env.DEV) {
        console.error('Signup failed:', err);
      };
    }
  }
  return { error, handleUserData };
}
