"use client"

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { ArrowLeft, Check, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import { EditContactInfoProps } from "@/components/Nav-bar/interfaces";
import { ContactFormValues } from "@/components/types/interfaces";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PhoneInputButton } from "../phoneInput";
import { editUserContactInfo } from "@/app/api/_lib/nodejs/profile";
import { deleteUserChat } from "@/app/api/_lib/nodejs/navbar";
import { AlertButton } from "@/components/Nav-bar/alertButtons";

/**
 * @dev Nested drawer that lets the user rename a contact or change its number.
 * Opens from the pencil in the contact-info drawer.
 */
export function EditContact({
  isMobile,
  swipeDirection,
  username,
  number,
  errors: serverErrors,
  contactError,
  refresh,
  onDeleted,
}: EditContactInfoProps) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // Delete sits behind a confirmation so a mis-tap can't drop the contact.
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Phone errors stay quiet until the user actually tries to save.
  const [attempted, setAttempted] = useState(false);

  // Current details of the contact, used to seed (and re-seed) the form.
  const defaults: ContactFormValues = {
    firstName: username ?? "",
    lastName: "",
    phone: number ?? "",
  };

  const {
    register,
    handleSubmit,
    setFocus,
    reset,
    control,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({ defaultValues: defaults });

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);

    // Re-open with the saved contact details, never with an abandoned edit.
    if (nextOpen) {
      reset(defaults);
      setFailed(null);
      setAttempted(false);
    }
    setConfirmDelete(false);
  };

  const handleDelete = async () => {
    setConfirmDelete(false);
    if (!number) {
      setFailed("This contact has no phone number.");
      return;
    }

    const result = await deleteUserChat(number);
    if (!result.ok) {
      setFailed(result.error ?? "Couldn't delete this chat. Please try again.");
      return;
    }

    refresh?.();
    onDeleted?.();
    setOpen(false);
  };

  const onSubmit = handleSubmit(
    async (values) => {
      setFailed(null);
      setAttempted(true);

      try {
        const result = await editUserContactInfo({
          firstName: values.firstName.trim(),
          lastName: values.lastName?.trim() ?? "",
          username: values.firstName.trim(),
          phoneNumber: values.phone ?? "",
        });

        // A rejected change keeps the drawer open so the user can fix it
        // instead of silently losing their input.
        if (!result.ok) {
          setFailed(result.error ?? contactError ?? "Couldn't save your changes. Please try again.");
          return;
        }

        refresh?.();
        setOpen(false);
      } catch {
        setFailed("Couldn't save your changes. Please try again.");
      }
    },
    (invalid) => {
      setAttempted(true);
      const first = Object.keys(invalid)[0] as keyof ContactFormValues | undefined;
      if (first) setFocus(first);
    },
  );

  const message = failed ?? serverErrors;

  return (
    <Drawer
      open={open}
      onOpenChange={handleOpenChange}
      showSwipeHandle={isMobile}
      swipeDirection={swipeDirection}
    >
      <DrawerTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Edit contact"
            className="shrink-0 text-muted-foreground hover:text-foreground hover:translate-y-0"
          >
            <Pencil />
          </Button>
        }
      />

      <DrawerContent
        className="max-md:w-full max-md:max-w-full"
        initialFocus={() => document.getElementById("edit-first-name")}
      >
        <DrawerHeader className="flex flex-row items-center gap-1 px-3 py-2">
          <DrawerClose
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Back to contact info"
                className="shrink-0 text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft />
              </Button>
            }
          />

          <DrawerTitle className="truncate">Edit contact</DrawerTitle>

          {/* Destructive action sits far from the back button to avoid mis-taps */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Delete contact"
            title="Delete contact"
            className="ml-auto shrink-0 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 />
          </Button>
          {confirmDelete && (
            <AlertButton
              title="Delete contact"
              description="This will also remove the user from your chat list"
              open={confirmDelete}
              onOpenChange={setConfirmDelete}
              onConfirm={handleDelete}
            />
          )}
        </DrawerHeader>

        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
            <FieldGroup className="gap-5">
              <Field data-invalid={errors.firstName ? true : undefined}>
                <FieldLabel
                  htmlFor="edit-first-name"
                  className="after:text-destructive after:content-['*']"
                >
                  First name
                </FieldLabel>
                <Input
                  id="edit-first-name"
                  placeholder="First name"
                  autoComplete="given-name"
                  aria-invalid={errors.firstName ? true : undefined}
                  {...register("firstName", { required: "First name is required" })}
                />
                {errors.firstName && <FieldError>{errors.firstName.message}</FieldError>}
              </Field>

              <Field data-invalid={errors.lastName ? true : undefined}>
                <FieldLabel htmlFor="edit-last-name">
                  Last name
                  <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                </FieldLabel>
                <Input
                  id="edit-last-name"
                  placeholder="Last name"
                  autoComplete="family-name"
                  aria-invalid={errors.lastName ? true : undefined}
                  {...register("lastName")}
                />
                {errors.lastName && <FieldError>{errors.lastName.message}</FieldError>}
              </Field>

              <Controller
                control={control}
                name="phone"
                rules={{ required: true, minLength: 10 }}
                render={({ field, fieldState }) => (
                  <PhoneInputButton
                    submited={attempted}
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    inputRef={field.ref}
                    error={fieldState.error}
                  />
                )}
              />
            </FieldGroup>
          </div>

          <DrawerFooter className="border-t border-border/60 pt-3">
            {message && (
              <p className="text-sm text-destructive" role="alert">
                {message}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting}
              className="w-full"
            >
              {isSubmitting ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Check />
              )}
              {isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          </DrawerFooter>
        </form>
      </DrawerContent>
    </Drawer>
  );
}
