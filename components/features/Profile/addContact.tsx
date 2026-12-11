"use client"

import {
    Drawer,
    DrawerContent,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer"
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button"
import {
    Field,
    FieldLabel,
    FieldGroup
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useIsMobile } from "@/hooks/use-mobile";
import { useRouter } from "next/navigation";
import { LoaderCircle, UserPlus2 } from "lucide-react";
import { useState } from "react";
import { ContactButtonSubmit, ContactFormValues } from "../../types/interfaces";
import { useHandleContact } from "@/app/api/_handlers/data-handlers";
import { useUserContactInfo } from "@/app/api/_providers/contact-provider";
import { PhoneInputButton } from "../phoneInput";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";

/**
 * 
 * @dev This function is used to let the users to add other users to their contact list. 
 */
export function ContactButoon({ title, context }: ContactButtonSubmit) {
    const [open, setOpen] = useState(false);
    const isMobile = useIsMobile();

    if (isMobile) {
        return (
            <Drawer showSwipeHandle open={open} onOpenChange={setOpen}>
                <AddContact title={title} context={context} />
            </Drawer>
        );
    }

    return (
        <Drawer swipeDirection="left" open={open} onOpenChange={setOpen}>
            <AddContact title={title} context={context} />
        </Drawer >
    );
}

function AddContact({ title, context }: ContactButtonSubmit) {
    const [submited, setSubmit] = useState<boolean | null>(false);
    const { handleContact, error: contactError } = useHandleContact();
    const { refresh } = useUserContactInfo();
    const router = useRouter();

    const {
        register,
        handleSubmit,
        setFocus,
        control,
        formState: { errors, isSubmitting },
    } = useForm<ContactFormValues>();

    const onSubmit = handleSubmit(
        async (data: ContactFormValues) => {
            const result = await handleContact(data);
            if (!result) {
                setSubmit(true);
                return;
            }
            setSubmit(false);
            // Refetch contacts before leaving so the chat page can resolve the
            // new contact's number to its user id and open the conversation.
            refresh();
            router.replace(`/chat?contact=${encodeURIComponent(data.phone)}`);
        },
        (errors) => {
            const first = Object.keys(errors)[0] as keyof ContactFormValues | undefined;
            if (first) setFocus(first);
            setSubmit(true);
        }
    );

    return (
        <>
            <DrawerTrigger render={
                <InteractiveHoverButton className="border-gray-400">
                    <UserPlus2 className="size-4" aria-hidden />
                    {title}
                </InteractiveHoverButton>
            } />
            <DrawerContent initialFocus={() => document.getElementById("first-name")}>
                <DrawerHeader>
                    <DrawerTitle className="text-center text-2xl font-semibold text-foreground">{context}</DrawerTitle>
                </DrawerHeader>
                <form onSubmit={onSubmit} noValidate>
                    <div className="flex-1 p-4">
                        <FieldGroup>
                            {/* First Name */}
                            <Field className="has-[input:invalid]:border-destructive has-[input:focus]:border-ring">
                                <FieldLabel
                                    className="after:text-destructive after:content-['*']"
                                    htmlFor="first-name"
                                >
                                    First Name
                                </FieldLabel>
                                <Input
                                    id="first-name"
                                    className="peer"
                                    placeholder="First name (required)"
                                    required
                                    {...register("firstName", { required: true })}
                                />

                                {errors.firstName && (
                                    <p className="mt-1 text-sm text-destructive">
                                        Field required
                                    </p>
                                )}
                            </Field>

                            {/* Last Name (optional) */}
                            <Field className="has-[input:invalid]:border-destructive has-[input:focus]:border-ring">
                                <FieldLabel htmlFor="last-name">Last Name</FieldLabel>
                                <Input
                                    id="last-name"
                                    className="peer"
                                    placeholder="Last name (optional)"
                                    {...register("lastName")}
                                />
                            </Field>

                            {/* Phone is bridged through a Controller so RHF
                                stores the E.164 number, not the national digits. */}
                            <Controller
                                control={control}
                                name="phone"
                                rules={{ required: true, minLength: 10 }}
                                render={({ field, fieldState }) => (
                                    <PhoneInputButton
                                        submited={submited}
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

                    <DrawerFooter>
                        {contactError && (
                            <p className="text-sm text-destructive" role="alert">
                                {contactError}
                            </p>
                        )}
                        {errors.root && (
                            <p className="text-sm text-destructive" role="alert">
                                {errors.root.message}
                            </p>
                        )}
                        <Button
                            type="submit"
                            className="h-8.5 w-full gap-2 hover:translate-y-0 hover:brightness-100 active:scale-[0.98]"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? (
                                <LoaderCircle className="animate-spin" />
                            ) : (
                                <UserPlus2 />
                            )}
                            {isSubmitting ? "Creating…" : "Create Contact"}
                        </Button>
                    </DrawerFooter>
                </form>
            </DrawerContent>
        </>
    );
}
