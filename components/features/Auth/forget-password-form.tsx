"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { user_forgetPassword } from "@/app/api/_lib/nodejs/authontication";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { RecoveryCard, actionStyle, inputStyle } from "./recovery-card";

export default function ForgetPasswordForm() {
  const [sentTo, setSentTo] = useState("");
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>();

  const submit = handleSubmit(async ({ email }) => {
    try {
      const response = await user_forgetPassword(email);
      if (response.ok) setSentTo(email);
      else if (response.fieldErrors?.email)
        setError(
          "email",
          { message: "Check your email address and try again." },
          { shouldFocus: true },
        );
      else
        setError("root", {
          message: "We couldn’t send the link. Try again in a few minutes.",
        });
    } catch {
      setError("root", {
        message:
          "Could not send the link. Check your connection and try again.",
      });
    }
  });

  if (sentTo)
    return (
      <RecoveryCard
        focusTitle

        title="Check your email"
        description={
          <>
            If there’s a Knock account for{" "}
            <strong className="font-medium text-foreground">
              <bdi>{sentTo}</bdi>
            </strong>
            , we’ve sent a reset link. It expires in 30 minutes.
          </>
        }
      >
        <Button
          className={actionStyle}

          onClick={() => setSentTo("")}
        >
          Use a different email
        </Button>
      </RecoveryCard>
    );

  return (
    <RecoveryCard
      title="Reset password"
      description="Enter your email address and we’ll send you a link to reset your password."
    >
      <form noValidate onSubmit={submit} className="grid gap-6">
        <div className="grid gap-2">
          <Label htmlFor="email">Email address</Label>
          <div className="relative">
            <Mail
              aria-hidden="true"
              strokeWidth={1.75}
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="john.doe@example.com"
              className={inputStyle + " ps-10"}
              required
              readOnly={isSubmitting}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email", {
                required: "Enter your email address.",
                pattern: {
                  value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                  message: "Enter an email address like name@example.com.",
                },
              })}
            />
          </div>
          {errors.email && (
            <p id="email-error" className="text-destructive">
              {errors.email.message}
            </p>
          )}
        </div>
        {errors.root && (
          <p role="alert" className="text-destructive">
            {errors.root.message}
          </p>
        )}
        <Button type="submit" className={actionStyle} disabled={isSubmitting}>
          {isSubmitting && <Spinner aria-hidden="true" />}
          <span role="status">
            {isSubmitting ? "Sending link…" : "Send reset link"}
          </span>
        </Button>
      </form>
    </RecoveryCard>
  );
}
