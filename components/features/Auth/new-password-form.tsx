"use client";

import { useState } from "react";
import Image from "next/image";
import { Card, CardHeader, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useForm } from "react-hook-form";
import { user_resetPassword } from "@/app/api/_lib/nodejs/authontication";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { RecoveryCard, actionStyle, inputStyle } from "./recovery-card";

const rules = [
  {
    error: "Use 8-25 characters.",
    test: /^.{8,25}$/,
  },
  {
    error: "Include both uppercase and lowercase letters.",
    test: /(?=.*[a-z])(?=.*[A-Z])/,
  },
  {
    error: "Include at least one number.",
    test: /\d/,
  },
  {
    error: "Include a symbol from @$!%*?&.",
    test: /[@$!%*?&]/,
  },
];

type Passwords = { password: string; confirm_password: string };

export function ResetPasswordForm({ token }: { token: string }) {
  const [result, setResult] = useState<"invalid" | "updated" | null>(null);
  const [visible, setVisible] = useState({
    password: false,
    confirm_password: false,
  });
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Passwords>();

  const submit = handleSubmit(async (values) => {
    try {
      const response = await user_resetPassword({ token, ...values });
      if (response.ok) setResult("updated");
      else if (response.fieldErrors?.password)
        setError(
          "password",
          { message: response.fieldErrors.password },
          { shouldFocus: true },
        );
      else if (response.status === 400) setResult("invalid");
      else
        setError("root", {
          message:
            "We couldn’t update your password. Try again in a few minutes.",
        });
    } catch {
      setError("root", {
        message:
          "Could not update your password. Check your connection and try again.",
      });
    }
  });

  if (!token || result === "invalid")
    return (
      <RecoveryCard
        focusTitle={!!result}
        title="This link no longer works"
        description="Reset links expire after 30 minutes and can only be used once."
      >
        <Button
          nativeButton={false}
          render={<Link href="/forget-password" />}
          className={actionStyle}
        >
          Request a new link
        </Button>
      </RecoveryCard>
    );

  if (result === "updated")
    return (
      <RecoveryCard
        focusTitle
        complete
        title="Password updated"
        description="Sign in to Knock with your new password."
      >
        <Button
          nativeButton={false}
          render={<Link href="/login" />}
          className={actionStyle}
        >
          Sign in
        </Button>
      </RecoveryCard>
    );

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-8">
      <Card className="w-full max-w-xl rounded-3xl shadow-md shadow-black/5 [--card-spacing:--spacing(5)] sm:[--card-spacing:--spacing(6)]">
        <CardHeader className="justify-items-center gap-1 text-center">
          <Image
            src="/kawaii-cat-logo.png"
            alt="Knock"
            width={56}
            height={56}
            className="mb-3 rounded-2xl"
          />
          <h1 className="font-heading text-xl font-semibold leading-tight tracking-tight">
            Set New Password
          </h1>
          <p className="text-base leading-normal text-foreground/70 text-pretty">
            Create a strong password for your account.
          </p>
        </CardHeader>
        <CardContent>
          <form noValidate onSubmit={submit} className="grid gap-3">
            {(["password", "confirm_password"] as const).map((name) => {
              const first = name === "password";
              const label = first ? "New Password" : "Confirm Password";
              const error = errors[name];
              const ToggleIcon = visible[name] ? EyeOff : Eye;
              return (
                <div key={name} className="grid gap-2">
                  <Label htmlFor={name}>
                    {label} <span aria-hidden="true">*</span>
                  </Label>
                  <div className="relative">
                    <Input
                      id={name}
                      type={visible[name] ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={8}
                      maxLength={25}
                      required
                      readOnly={isSubmitting}
                      placeholder="••••••••••"
                      className={inputStyle + " pe-12"}
                      aria-invalid={!!error}
                      aria-describedby={error ? name + "-error" : undefined}
                      {...register(name, {
                        required: first
                          ? "Enter a new password."
                          : "Enter your password again.",
                        validate: first
                          ? (value) => {
                              if (/[^A-Za-z0-9@$!%*?&]/.test(value))
                                return "Use only A–Z, a–z, numbers and @$!%*?&.";
                              const missing = rules.find(
                                (rule) => !rule.test.test(value),
                              );
                              return missing?.error ?? true;
                            }
                          : (value, values) =>
                              value === values.password ||
                              "Passwords don't match. Enter the same password in both fields.",
                      })}
                    />
                    <button
                      type="button"
                      className="absolute top-1/2 -translate-y-1/2 end-0 grid size-11 place-items-center rounded-lg text-foreground/70 hover:text-foreground focus-visible:outline-solid focus-visible:outline-2 focus-visible:-outline-offset-4"
                      aria-label={
                        (visible[name] ? "Hide " : "Show ") +
                        (first ? "new password" : "password confirmation")
                      }
                      onClick={() =>
                        setVisible((prev) => ({ ...prev, [name]: !prev[name] }))
                      }
                    >
                      <ToggleIcon className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                  {error && (
                    <p id={name + "-error"} className="text-destructive">
                      {error.message}
                    </p>
                  )}
                </div>
              );
            })}
            {errors.root && (
              <p role="alert" className="text-destructive">
                {errors.root.message}
              </p>
            )}
            <Button
              type="submit"
              className={
                actionStyle +
                " md:min-h-11 bg-linear-to-b from-neutral-700 to-neutral-900 text-white shadow-none dark:from-neutral-100 dark:to-neutral-300 dark:text-neutral-950"
              }
              disabled={isSubmitting}
            >
              {isSubmitting && <Spinner aria-hidden="true" />}
              <span role="status">
                {isSubmitting ? "Updating password…" : "Update Password"}
              </span>
            </Button>
          </form>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 text-sm text-foreground/70">
            Remember your password?
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Back to login
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
