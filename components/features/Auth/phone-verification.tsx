"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Loader2,
  Phone,
  Search,
  ShieldCheck,
} from "lucide-react"
import {
  getCountries,
  getCountryCallingCode,
} from "react-phone-number-input"
import { parsePhoneNumberFromString } from "libphonenumber-js"
import countryLabelsEn from "react-phone-number-input/locale/en.json"
import type { Auth, ConfirmationResult, RecaptchaVerifier } from "firebase/auth"
import { REGEXP_ONLY_DIGITS } from "input-otp"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { cn } from "cn"
import {
  readNextPath,
  usePhoneVerification,
  withNext,
} from "@/app/api/_handlers/auth-handlers"

type CountryCode = ReturnType<typeof getCountries>[number]

const countryLabels = countryLabelsEn as Record<string, string>
const countryOptions = getCountries()
  .map((code) => ({
    code,
    name: countryLabels[code] ?? code,
    callingCode: getCountryCallingCode(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name))

function countryFlag(countryCode: string) {
  return String.fromCodePoint(
    ...countryCode
      .toUpperCase()
      .split("")
      .map((char) => 127397 + char.charCodeAt(0)),
  )
}

function firebaseErrorMessage(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : ""

  switch (code) {
    case "auth/invalid-phone-number":
      return "That phone number doesn't look right. Check it and try again."
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again."
    case "auth/code-expired":
      return "That code has expired. Request a new one."
    case "auth/invalid-verification-code":
      return "That code is incorrect. Please try again."
    case "auth/missing-verification-code":
      return "Enter the 6-digit code from the text message."
    case "auth/credential-already-in-use":
    case "auth/account-exists-with-different-credential":
      return "This phone number is already linked to another account."
    case "auth/quota-exceeded":
      return "The SMS quota has been reached. Please try again later."
    case "auth/captcha-check-failed":
      return "The security check failed. Please try again."
    default:
      return "Something went wrong. Please try again."
  }
}

export function PhoneVerification() {
  const router = useRouter()
  const {
    status,
    account,
    error,
    setError,
    fieldErrors,
    sending,
    verifying,
    sendCode,
    verifyCode,
  } = usePhoneVerification()

  const [step, setStep] = React.useState<"phone" | "otp">("phone")
  const [country, setCountry] = React.useState<CountryCode>("IN")
  const [countryOpen, setCountryOpen] = React.useState(false)
  const [nationalNumber, setNationalNumber] = React.useState("")
  const [otp, setOtp] = React.useState("")
  const [cooldown, setCooldown] = React.useState(0)
  const [sendingSms, setSendingSms] = React.useState(false)

  const confirmationRef = React.useRef<ConfirmationResult | null>(null)
  const recaptchaRef = React.useRef<RecaptchaVerifier | null>(null)
  const recaptchaContainerRef = React.useRef<HTMLDivElement | null>(null)
  const sendingRef = React.useRef(false)
  const verifyingRef = React.useRef(false)

  const callingCode = getCountryCallingCode(country)
  const parsed = nationalNumber
    ? parsePhoneNumberFromString(nationalNumber, country)
    : undefined
  const e164 = parsed?.number
  const nationalInvalid = Boolean(nationalNumber) && !parsed?.isPossible()
  const busy = sending || sendingSms || verifying

  // Simple one-second countdown for the resend button.
  React.useEffect(() => {
    if (cooldown <= 0) return
    const timer = setTimeout(() => {
      setCooldown((value) => Math.max(0, value - 1))
    }, 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const releaseRecaptcha = React.useCallback(() => {
    const verifier = recaptchaRef.current
    recaptchaRef.current = null
    try {
      verifier?.clear()
    } catch {
      // Already destroyed by an earlier call; nothing left to release.
    }
    recaptchaContainerRef.current?.replaceChildren()
  }, [])

  // Builds a verifier lazily, each one in its own throwaway mount node so a
  // fresh grecaptcha.render() never targets a node that already hosts a widget.
  const getRecaptcha = React.useCallback(async (auth: Auth) => {
    if (recaptchaRef.current) return recaptchaRef.current

    const host = recaptchaContainerRef.current
    if (!host) throw new Error("reCAPTCHA container is not ready")

    const { RecaptchaVerifier } = await import("firebase/auth")

    host.replaceChildren()
    const mount = document.createElement("div")
    host.appendChild(mount)

    const verifier = new RecaptchaVerifier(auth, mount, { size: "invisible" })
    recaptchaRef.current = verifier
    return verifier
  }, [])

  // Release the invisible reCAPTCHA widget when the page goes away.
  React.useEffect(() => {
    return () => {
      releaseRecaptcha()
    }
  }, [releaseRecaptcha])

  async function handleSend(event?: React.SubmitEvent<HTMLFormElement>) {
    event?.preventDefault()
    if (sendingRef.current || busy) return

    setError(null)

    if (!nationalNumber.trim()) {
      setError("Enter your phone number.")
      return
    }

    if (!e164 || !parsed?.isValid()) {
      setError("Enter a valid phone number for the selected country.")
      return
    }

    sendingRef.current = true
    setSendingSms(true)
    try {
      // The server checks the pending signup and number availability before we
      // spend an SMS on it.
      const allowed = await sendCode(e164)
      if (!allowed) return

      const [{ auth }, { signInWithPhoneNumber }] = await Promise.all([
        import("@/config/firebase"),
        import("firebase/auth"),
      ])

      const verifier = await getRecaptcha(auth)

      const confirmation = await signInWithPhoneNumber(
        auth,
        e164,
        verifier,
      )

      confirmationRef.current = confirmation
      setOtp("")
      setStep("otp")
      setCooldown(30)
    } catch (err) {
      // reCAPTCHA tokens are single-use, so start the next attempt with a clean
      // widget instead of reusing a spent one.
      releaseRecaptcha()
      setError(firebaseErrorMessage(err))
      if (process.env.NODE_ENV !== "production") {
        console.error("Phone sign-in failed:", err)
      }
    } finally {
      sendingRef.current = false
      setSendingSms(false)
    }
  }

  async function handleVerify(codeOverride?: string) {
    const code = codeOverride ?? otp
    if (verifyingRef.current || verifying) return

    setError(null)

    if (!confirmationRef.current) {
      setError("Request a new code to continue.")
      setStep("phone")
      return
    }

    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code from the text message.")
      return
    }

    verifyingRef.current = true
    try {
      const result = await confirmationRef.current.confirm(code)
      const idToken = await result.user.getIdToken()

      // The server verifies the Firebase token, binds the phone number to the
      // pending signup, and only then issues our session cookie.
      const ok = await verifyCode(idToken, readNextPath() ?? "/chat")
      if (!ok) setOtp("")
    } catch (err) {
      setOtp("")
      setError(firebaseErrorMessage(err))
      if (process.env.NODE_ENV !== "production") {
        console.error("Phone code confirmation failed:", err)
      }
    } finally {
      verifyingRef.current = false
    }
  }

  function handleOtpChange(value: string) {
    setOtp(value)
    setError(null)
    if (value.length === 6) void handleVerify(value)
  }

  async function handleResend() {
    if (cooldown > 0 || busy) return
    await handleSend()
  }

  function handleChangeNumber() {
    setStep("phone")
    setOtp("")
    setError(null)
    confirmationRef.current = null
    releaseRecaptcha()
  }

  // Visitors who never signed up, or whose 15-minute pending token expired,
  // cannot verify a number, send them back through the login form.
  if (status !== "ready") {
    return (
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Verify your phone number</CardTitle>
          <CardDescription>
            {status === "loading"
              ? "Checking your signup session…"
              : "Your verification session has expired."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {status === "loading" ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <FieldGroup>
              <FieldDescription className="text-center">
                {error ?? "Please log in again to continue verifying your phone number."}
              </FieldDescription>
              <Button
                type="button"
                className="w-full"
                onClick={() => router.replace(withNext("/login"))}
              >
                Back to log in
              </Button>
            </FieldGroup>
          )}
        </CardContent>
      </Card>
    )
  }

  return (
    <>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            {step === "phone"
              ? "Verify your phone number"
              : "Enter the verification code"}
          </CardTitle>
          <CardDescription>
            {step === "phone" ? (
              <>We&apos;ll text a 6-digit code to confirm it&apos;s you.</>
            ) : (
              <>
                We sent a code to{" "}
                <span className="font-medium text-foreground">{e164}</span>.
              </>
            )}
          </CardDescription>
        </CardHeader>

        <CardContent>
          {step === "phone" ? (
            <form onSubmit={handleSend} noValidate>
              <FieldGroup>
                <Field data-invalid={nationalInvalid || undefined}>
                  <FieldLabel htmlFor="phone-number">Phone number</FieldLabel>

                  <div
                    className={cn(
                      "flex h-9 w-full min-w-0 items-center overflow-hidden rounded-lg border border-input bg-transparent shadow-xs",
                      "transition-[color,box-shadow]",
                      "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
                      "dark:bg-input/30",
                      nationalInvalid &&
                      "border-destructive focus-within:border-destructive focus-within:ring-destructive/20",
                    )}
                  >
                    <Popover open={countryOpen} onOpenChange={setCountryOpen}>
                      <PopoverTrigger
                        render={
                          <Button
                            type="button"
                            variant="ghost"
                            aria-label={`Select country. Current country: ${countryLabels[country]}`}
                            aria-expanded={countryOpen}
                            className="h-full shrink-0 gap-1 rounded-none border-r border-input bg-transparent px-2.5 shadow-none hover:bg-muted/50"
                          />
                        }
                      >
                        <span className="text-base leading-none" aria-hidden="true">
                          {countryFlag(country)}
                        </span>
                        <ChevronDown className="size-3.5 text-muted-foreground" />
                      </PopoverTrigger>

                      <PopoverContent align="start" sideOffset={4} className="w-75 p-0">
                        <Command>
                          <div className="flex items-center border-b px-3">
                            <Search className="mr-2 size-4 shrink-0 text-muted-foreground" />
                            <CommandInput
                              placeholder="Search countries"
                              className="h-9 border-0 focus-visible:ring-0"
                            />
                          </div>

                          <CommandList className="max-h-64">
                            <CommandEmpty>No country found.</CommandEmpty>
                            <CommandGroup>
                              {countryOptions.map((option) => (
                                <CommandItem
                                  key={option.code}
                                  value={`${option.name} ${option.code} +${option.callingCode}`}
                                  onSelect={() => {
                                    setCountry(option.code)
                                    setCountryOpen(false)
                                    setNationalNumber("")
                                    setError(null)
                                  }}
                                  className="flex cursor-pointer items-center gap-2.5 px-3 py-2"
                                >
                                  <span className="text-base" aria-hidden="true">
                                    {countryFlag(option.code)}
                                  </span>
                                  <span className="min-w-0 flex-1 truncate">
                                    {option.name}
                                    <span className="ml-1.5 text-muted-foreground">
                                      (+{option.callingCode})
                                    </span>
                                  </span>
                                  {country === option.code && (
                                    <Check className="size-4 shrink-0" />
                                  )}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>

                    <span className="shrink-0 pl-2.5 text-sm text-muted-foreground">
                      +{callingCode}
                    </span>

                    <Input
                      id="phone-number"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      autoFocus
                      placeholder="Phone number"
                      value={nationalNumber}
                      aria-invalid={nationalInvalid || undefined}
                      className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-2.5 text-base shadow-none focus-visible:ring-0 md:text-sm"
                      onChange={(event) => {
                        const digits = event.target.value
                          .replace(/\D/g, "")
                          .slice(0, 15 - callingCode.length)
                        setNationalNumber(digits)
                        setError(null)
                      }}
                    />
                  </div>

                  {fieldErrors?.number ? (
                    <FieldError>{fieldErrors.number}</FieldError>
                  ) : nationalInvalid ? (
                    <FieldError>
                      Enter a valid phone number for the selected country.
                    </FieldError>
                  ) : (
                    <FieldDescription>
                      Standard message rates may apply.
                    </FieldDescription>
                  )}
                </Field>

                <Field>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={busy || !nationalNumber.trim()}
                  >
                    {sending || sendingSms ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Sending code…
                      </>
                    ) : (
                      <>
                        <Phone className="size-4" />
                        Send code
                      </>
                    )}
                  </Button>

                  {account?.email && (
                    <FieldDescription className="text-center">
                      Verifying{" "}
                      <span className="font-medium text-foreground">
                        {account.email}
                      </span>
                    </FieldDescription>
                  )}

                  <FieldDescription className="text-center">
                    Already verified? <Link href="/login">Log in</Link>
                  </FieldDescription>
                </Field>
              </FieldGroup>
            </form>
          ) : (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void handleVerify()
              }}
              noValidate
            >
              <FieldGroup>
                <Field data-invalid={Boolean(error) || undefined}>
                  <div className="flex items-center justify-between">
                    <FieldLabel htmlFor="otp">Verification code</FieldLabel>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={cooldown > 0 || busy}
                      onClick={() => void handleResend()}
                    >
                      {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code"}
                    </Button>
                  </div>

                  <div className="flex justify-center py-1">
                    <InputOTP
                      id="otp"
                      name="otp"
                      maxLength={6}
                      pattern={REGEXP_ONLY_DIGITS}
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      value={otp}
                      onChange={handleOtpChange}
                      disabled={verifying}
                    >
                      <InputOTPGroup className="gap-2">
                          {[0, 1, 2, 3, 4, 5].map((index) => (
                            <InputOTPSlot
                              key={index}
                              index={index}
                              className="h-11 w-10 rounded-lg border border-input bg-transparent text-base font-semibold sm:h-12 sm:w-11"
                            />
                          ))}
                        </InputOTPGroup>
                    </InputOTP>
                  </div>

                  {error ? (
                    <FieldError className="text-center">{error}</FieldError>
                  ) : (
                    <FieldDescription className="text-center">
                      Didn&apos;t get it? Check your messages or resend the code.
                    </FieldDescription>
                  )}
                </Field>

                <Field>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={busy || otp.length !== 6}
                  >
                    {verifying ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        Verifying…
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="size-4" />
                        Verify phone
                      </>
                    )}
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    className="w-full"
                    onClick={handleChangeNumber}
                    disabled={verifying}
                  >
                    <ArrowLeft className="size-4" />
                    Use a different number
                  </Button>
                </Field>
              </FieldGroup>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Invisible reCAPTCHA mounts outside the card so its challenge is never
          clipped by the card's overflow. */}
      <div ref={recaptchaContainerRef} aria-hidden="true" />
    </>
  )
}
