"use client"

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button"
import {
  Field,
  FieldLabel,
} from "@/components/ui/field"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumber,
} from "react-phone-number-input";
import type { E164Number } from "libphonenumber-js/core";
import countryLabelsEn from "react-phone-number-input/locale/en.json";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { cn } from "@/lib/utils";
import {
  Check,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  LoaderCircle,
  Search,
} from "lucide-react";
import { useUserLink } from "@/app/api/_handlers/data-handlers";
import { useNumberExist } from "@/app/api/_handlers/data-handlers";
import { PhoneInputButtonProps } from "../types/interfaces";
import { ShareDialog } from "./ChatSidebar/buttons/shareLink";
import { useIsMobile } from "@/hooks/use-mobile";

type CountryCode = ReturnType<typeof getCountries>[number];
const countryLabels = countryLabelsEn as Record<string, string>;

const countryOptions = getCountries()
  .map((code) => ({
    code,
    name: countryLabels[code] ?? code,
    callingCode: getCountryCallingCode(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

function countryFlag(countryCode: string) {
  return String.fromCodePoint(
    ...countryCode
      .toUpperCase()
      .split("")
      .map((char) => 127397 + char.charCodeAt(0)),
  );
}

export function PhoneInputButton({ submited, value, onChange, onBlur, inputRef, error }: PhoneInputButtonProps) {
  // An existing number (E.164) can be passed in to pre-fill the field.
  const initialNumber = useMemo(() => {
    if (!value) return undefined;

    try {
      return parsePhoneNumber(value);
    } catch {
      return undefined;
    }
  }, [value]);

  const [country, setCountry] = useState<CountryCode>(initialNumber?.country ?? "US");
  const [countryOpen, setCountryOpen] = useState(false);

  // Always store the complete number in E.164 format, e.g. +14155552671.
  const [phone, setPhone] = useState<E164Number | undefined>(
    initialNumber?.number as E164Number | undefined,
  );

  const [checking, setChecking] = useState(false);
  const [exists, setExist] = useState<boolean | null>(null);
  const [link, setLink] = useState<string | undefined>();
  const [nationalInput, setNationalInput] = useState(initialNumber?.nationalNumber ?? "");
  const [lookupFailed, setLookupFailed] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const isMobile = useIsMobile();

  const { handleUserLink } = useUserLink();
  const { checkNumberExist } = useNumberExist();

  // Prevent older asynchronous checks from overwriting newer results.
  const lookupId = useRef(0);
  const lookupTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (lookupTimer.current) clearTimeout(lookupTimer.current);
    };
  }, []);

  const parsedPhone = phone ? parsePhoneNumber(phone) : undefined;
  const wrongLength = Boolean(nationalInput) && !parsedPhone?.isPossible();
  const missing = Boolean(submited) && !nationalInput;
  const invalid = missing || wrongLength;
  const callingCode = getCountryCallingCode(country);

  const runLookup = async (value: E164Number) => {
    const currentLookup = ++lookupId.current;
    setChecking(true);

    try {
      // true = the number is already on Knock.
      const exists = await checkNumberExist(value);
      if (currentLookup !== lookupId.current) return;

      // `undefined` means the lookup itself failed (network/HTTP error) —
      // not that the number is on or off Knock.
      if (exists === undefined) {
        setLookupFailed(true);
        setExist(null);
        return;
      }

      setExist(exists);

      // Not on Knock → offer an invite link.
      if (!exists) {
        const inviteLink = await handleUserLink();

        if (currentLookup !== lookupId.current) return;
        setLink(inviteLink);
      }
    } catch {
      if (currentLookup === lookupId.current) {
        setLookupFailed(true);
        setExist(null);
        setLink(undefined);
      }
    } finally {
      if (currentLookup === lookupId.current) {
        setChecking(false);
      }
    }
  };

  const handlePhoneChange = (value?: E164Number) => {
    setPhone(value);
    // Hand react-hook-form the E.164 number directly. The visible input holds
    // national digits, so letting RHF read the DOM would submit bare digits
    // and the API's `z.e164()` validation would reject the contact.
    onChange(String(value ?? ""));
    setExist(null);
    setLink(undefined);
    setLookupFailed(false);
    setChecking(false);

    if (lookupTimer.current) {
      clearTimeout(lookupTimer.current);
      lookupTimer.current = null;
    }

    // Invalidate any request already in flight for a previous value.
    ++lookupId.current;

    const parsed = value ? parsePhoneNumber(value) : undefined;

    // A partial number is not worth a round-trip: wait until it is complete
    // and valid, then fire once ~400ms after the user stops typing.
    if (!parsed?.isValid()) return;

    lookupTimer.current = setTimeout(() => {
      lookupTimer.current = null;
      void runLookup(parsed.number as E164Number);
    }, 400);
  };

  const handleCountryChange = (nextCountry: CountryCode) => {
    setCountryOpen(false);

    if (nextCountry === country) return;

    // Preserve the national number when the country changes.
    const nationalNumber = phone
      ? parsePhoneNumber(phone)?.nationalNumber
      : undefined;

    setCountry(nextCountry);

    if (nationalNumber) {
      // Apply the NEW calling code to the existing national number.
      const nextPhone = (
        `+${getCountryCallingCode(nextCountry)}${nationalNumber}`
      ) as E164Number;

      void handlePhoneChange(nextPhone);
    } else {
      // Invalidate any pending lookup if the field is empty.
      ++lookupId.current;
      setPhone(undefined);
      setExist(null);
      setLink(undefined);
      setChecking(false);
    }
  };

  const handleNationalInputChange = (rawValue: string) => {
    const callingCode = getCountryCallingCode(country);

    let digits = rawValue.replace(/\D/g, "");

    // Also support pasting a full international number.
    if (
      rawValue.trim().startsWith("+") &&
      digits.startsWith(callingCode)
    ) {
      digits = digits.slice(callingCode.length);
    }

    // US national numbers contain 10 digits.
    const maxDigits =
      country === "US" ? 10 : 15 - callingCode.length;

    digits = digits.slice(0, maxDigits);

    setNationalInput(digits);

    const parsed = digits
      ? parsePhoneNumberFromString(digits, country)
      : undefined;

    void handlePhoneChange(
      parsed?.number as E164Number | undefined,
    );
  };

  return (
    <Field data-invalid={invalid || undefined} className="gap-1.5">
      <FieldLabel
        className="after:text-destructive after:content-['*']"
        htmlFor="phone-number"
      >
        Phone Number
      </FieldLabel>

      {/* Phone input styled to match your shadcn Input */}
      <div
        className={cn(
          "flex h-8.5 w-full min-w-0 items-center overflow-hidden rounded-md",
          "border border-input bg-transparent shadow-xs",
          "transition-[color,box-shadow]",
          "focus-within:border-ring",
          "focus-within:ring-[3px] focus-within:ring-ring/30",
          "dark:bg-input/30",
          invalid &&
          "border-destructive focus-within:border-destructive focus-within:ring-destructive/20",
        )}
      >
        {/* Country dropdown */}
        <Popover open={countryOpen} onOpenChange={setCountryOpen}>
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                aria-label={`Select country. Current country: ${countryLabels[country]}`}
                aria-expanded={countryOpen}
                className={cn(
                  "h-full shrink-0 gap-1.5 rounded-none border-r border-input",
                  "bg-transparent px-2.5 shadow-none",
                  "hover:bg-muted/50",
                )}
              />
            }
          >
            <span className="text-base leading-none" aria-hidden="true">
              {countryFlag(country)}
            </span>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </PopoverTrigger>

          <PopoverContent
            align="start"
            sideOffset={4}
            className="w-75 p-0"
          >
            <Command>
              <div className="flex items-center border-b px-3">
                <Search className="mr-2 size-4 shrink-0 text-muted-foreground" />
                <CommandInput
                  placeholder="Search for countries"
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
                      onSelect={() => handleCountryChange(option.code)}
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
                        <Check className="size-4 shrink-0 text-foreground" />
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>

        {/* Fixed country code + national number */}
        <span className="shrink-0 pl-2.5 text-sm text-muted-foreground">
          +{callingCode}
        </span>

        <Input
          id="phone-number"
          ref={inputRef}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="Phone number (required)"
          value={nationalInput}
          aria-invalid={invalid}
          className={cn(
            "h-full min-w-0 flex-1 rounded-none border-0",
            "bg-transparent px-2.5 text-sm shadow-none",
            "focus-visible:ring-0 focus-visible:ring-offset-0",
            "placeholder:text-muted-foreground",
          )}
          onChange={(e) => handleNationalInputChange(e.target.value)}
          onBlur={onBlur}
        />
      </div>

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error.message}
        </p>
      )}

      {/* Validation and lookup status */}
      <div className="mt-1 text-sm" aria-live="polite">
        {checking && phone ? (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <LoaderCircle className="size-3.5 animate-spin" />
            Checking…
          </span>
        ) : exists === true ? (
          <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
            <CircleCheck className="size-3.5" />
            This number is on Knock
          </span>
        ) : exists === false ? (
          <span className="flex flex-wrap items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <CircleAlert className="size-3.5" />
            <span>Not on Knock yet.</span>

            {link && (
              <ShareDialog
                title="Invite"
                url={link}
                shareOpen={shareOpen}
                onOpenChange={setShareOpen}
                showTrigger
                isMobile={isMobile}
              />
            )}
          </span>
        ) : lookupFailed ? (
          <p className="text-destructive">
            Couldn’t check this number, please try again.
          </p>
        ) : wrongLength ? (
          <p className="text-destructive">
            Enter a valid phone number for the selected country.
          </p>
        ) : missing ? (
          <p className="text-destructive">Field required</p>
        ) : null}
      </div>
    </Field>
  );
}
