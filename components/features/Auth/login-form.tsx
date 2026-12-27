"use client"

import { cn } from "cn"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import Link from 'next/link'
import { useLogin, readNextPath } from "@/app/api/_handlers/auth-handlers"
import { NextLink } from "@/components/features/next-link"
import { getIdToken, getRedirectResult, signInWithPopup, signInWithRedirect } from "firebase/auth"
import { auth, googleProvider } from "@/config/firebase"
import { useEffect, useState } from "react"
import { EventMessage } from "@/components/Nav-bar/eventMessage"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Lock, MailIcon } from "lucide-react"

export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"div">) {

  const [errors, setError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const { loading, error, fieldErrors, handleLoginSubmit, handleLoginWithGoogle } = useLogin();
  const isBusy = authLoading || loading;

  // ─── Google Sign-In ───────────────────────────────────────────

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      // firestore id token
      const tokenId = await result.user.getIdToken();
      // The hook owns navigation: it replaces with `next` on success and
      // redirects to /otp when the phone number is still unverified.
      await handleLoginWithGoogle(readNextPath() ?? '/chat', tokenId);
    } catch (err: any) {
      if (err.code === "auth/popup-closed-by-user") {
        setError("You closed the popup.");
      } else if (err.code === "auth/popup-blocked") {
        // Fall back to redirect, this often happens in mobiles
        await signInWithRedirect(auth, googleProvider);
      } else if (err.code === "auth/account-exists-with-different-credential") {
        setError("This email is already registered. Please log in using the method you originally used.");
      } else {
        setError(err.message || "Google sign-in failed.");
      }
    } finally {
      setAuthLoading(false);
    }
  };

  async function handleRedirectResult() {
    try {
      const result = await getRedirectResult(auth);
      if (result) {
        const user = result.user;
        const tokenId = await getIdToken(user);
        await handleLoginWithGoogle(readNextPath() ?? '/chat', tokenId);
      }
      // If result is null, no redirect sign-in happened (normal page load)
    } catch (error) {
      setError("Popup blocked. Please allow popups.");
    }
  }

  // Call this once on app mount
  useEffect(() => {
    handleRedirectResult();
  }, []);

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Welcome back</CardTitle>
          <CardDescription>
            Login with your Apple or Google account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form noValidate aria-disabled={isBusy} onSubmit={(e) => {
            if (authLoading) return;
            handleLoginSubmit(e, readNextPath() ?? '/chat');
          }}>
            <FieldGroup>
              <Field>
                <Button variant="outline" type="button">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                    <path
                      d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"
                      fill="currentColor"
                    />
                  </svg>
                  Login with Apple
                </Button>
                <Button variant="outline" type="button" disabled={isBusy} onClick={handleGoogleSignIn}>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
                    <path
                      d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                      fill="currentColor"
                    />
                  </svg>
                  Login with Google
                </Button>
                {errors && (
                  <EventMessage
                    title={errors}
                    tone={"error"}
                    duration={6000}
                    onClose={() => setError(null)}
                  />
                )}
              </Field>
              <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
                Or continue with
              </FieldSeparator>
              <Field className="has-[input:invalid]:border-destructive has-[input:focus]:border-ring">
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id="email"
                    type="email"
                    name="email"
                    placeholder="m@example.com"
                    required
                    autoComplete="email"
                    aria-invalid={!!fieldErrors?.email}
                    className={fieldErrors?.email ? "input-error" : ""}
                  />
                  <InputGroupAddon>
                    <MailIcon />
                  </InputGroupAddon>
                </InputGroup>
              </Field>
              <Field className="has-[input:invalid]:border-destructive has-[input:focus]:border-ring">
                <div className="flex items-center">
                  <FieldLabel className={fieldErrors?.password ? "input-error" : ""} htmlFor="password">Password</FieldLabel>
                  <Link
                    href="forget-password"
                    className="ml-auto text-sm underline-offset-4 hover:underline"
                  >
                    Forgot your password?
                  </Link>
                </div>
                <InputGroup>
                <InputGroupInput
                  id="password"
                  type="password"
                  name="password"
                  placeholder="••••••••"
                  required
                  autoComplete="current-password"
                  aria-invalid={!!fieldErrors?.password}
                  />
                  <InputGroupAddon>
                  <Lock />
                  </InputGroupAddon>
                  </InputGroup>
                {error && <span className="text-destructive text-xs">{error}</span>}
              </Field>
              <Field>
                <Button type="submit" disabled={loading}>Login</Button>
                <FieldDescription className="text-center">
                  Don&apos;t have an account? <NextLink href="/signup">Sign up</NextLink>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
      <FieldDescription className="px-6 text-center">
        By clicking continue, you agree to our <Link href="terms">Terms of Service</Link>{" "}
        and <Link href="policy">Privacy Policy</Link>.
      </FieldDescription>
    </div>
  );
}
