"use client"

import { Input } from "@/components/ui/input";
import Link from "next/link";
import { useState } from "react";

export default function ForgetPasswordForm() {

  const [email, setEmail] = useState("");

  function handleForgetPasswordSubmit() {
    const form = new FormData;
    const email = String(form.get("forget-password"));
    setEmail(email);
  }

  return (
    <>
      <form onSubmit={handleForgetPasswordSubmit}>
        <h1>Forgot your password?</h1>
        <p>Enter your email and we'll send you a reset link.</p>
        <Input
          id="forget-password"
          type="forget-password"
          placeholder="you@example.com"
          value={email}
          aria-label="forget-password"
          autoComplete="email"
          required
        >
          Email address</Input>
        <button type="submit">Send Reset Link</button>
        <p>Remember your password?
          <Link href={"/signup"}>Signup</Link>
        </p>
      </form>
    </>
  );
}
