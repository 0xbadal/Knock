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
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import Link from 'next/link'
import { NextLink } from "@/components/features/next-link"
import { useSignup, withNext } from "@/app/api/_handlers/auth-handlers"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { Info, Lock, MailIcon, UserRound } from "lucide-react"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"

export function SignupForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const { error, fieldErrors, loading, handleSignupSubmit } = useSignup();
  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Create your account</CardTitle>
          <CardDescription>
            Enter your email below to create your account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => { handleSignupSubmit(e, withNext('/otp')) }}>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="name">
                  Username
                </FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id="name"
                    name="username"
                    type="text"
                    placeholder="John_Doe"
                    required
                    autoComplete="new-username"
                    aria-invalid={!!fieldErrors?.username}
                  />
                  <InputGroupAddon>
                    <UserRound />
                  </InputGroupAddon>
                </InputGroup>
                {fieldErrors?.username && (
                  <span className="text-destructive text-xs">{fieldErrors.username}</span>
                )}
              </Field>
              <Field>
                <FieldLabel htmlFor="email">
                  Email
                  {/* Tooltip Text */}
                  <div className="-translate-x-4">
                    <Tooltip>
                      <TooltipTrigger render={<Button variant="link"><Info /></Button>} />
                      <TooltipContent side="right">
                        <p>Sign in with Google for secure, password-free access as an login method.</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </FieldLabel>
                <InputGroup>
                  <InputGroupInput
                    id="email"
                    name="email"
                    type="email"
                    placeholder="m@example.com"
                    required
                    autoComplete="new-email"
                    aria-invalid={!!fieldErrors?.email}
                  />
                  <InputGroupAddon>
                    <MailIcon />
                  </InputGroupAddon>
                </InputGroup>
                {fieldErrors?.email && (
                  <span className="text-destructive text-xs">{fieldErrors.email}</span>
                )}
              </Field>
              <Field>
                <Field className="grid grid-cols-2 gap-4">
                  <Field>
                    <FieldLabel htmlFor="password">Password</FieldLabel>
                    <InputGroup>
                      <InputGroupInput
                        id="password"
                        name="password"
                        type="password"
                        placeholder="••••••••"
                        required
                        autoComplete="new-password"
                        aria-invalid={!!fieldErrors?.password}
                      />
                      <InputGroupAddon>
                        <Lock />
                      </InputGroupAddon>
                    </InputGroup>
                    {fieldErrors?.password && (
                      <span className="text-destructive text-xs">{fieldErrors.password}</span>
                    )}
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="confirm-password">
                      Confirm Password
                    </FieldLabel>
                    <InputGroup>
                      <InputGroupInput
                        id="confirm-password"
                        name="confirm_password"
                        type="password"
                        placeholder="••••••••"
                        required
                        autoComplete="new-password"
                        aria-invalid={!!fieldErrors?.confirm_password}
                      />
                      <InputGroupAddon>
                        <Lock />
                      </InputGroupAddon>
                    </InputGroup>
                    {fieldErrors?.confirm_password && (
                      <span className="text-destructive text-xs">{fieldErrors.confirm_password}</span>
                    )}
                  </Field>
                </Field>
                <FieldDescription>
                  Must be at least 8 characters long.
                </FieldDescription>
              </Field>
              <Field>
                <Button type="submit" disabled={loading}>Create Account</Button>
                {error && !fieldErrors && <span className="text-destructive text-xs">{error}</span>}
                <FieldDescription className="text-center">
                  Already have an account? <NextLink href="/login">Log in</NextLink>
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
