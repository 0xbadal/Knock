"use client"

import {
    Drawer,
    DrawerContent,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer"
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button"
import {
    Field,
    FieldLabel,
    FieldGroup
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useIsMobile } from "@/hooks/use-mobile";
import "react-phone-number-input/style.css";
import { UserPlus2 } from "lucide-react";
import { useState } from "react";
import { ContactButtonSubmit, ContactFormValues } from "../../types/interfaces";
import { useHandleContact } from "@/app/api/_handlers/data-handlers";
import { PhoneInputButton } from "../phoneInput";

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
        <Drawer swipeDirection="left">
            <AddContact title={title} context={context} />
        </Drawer >
    );
}

function AddContact({ title, context }: ContactButtonSubmit) {
    const [submited, setSubmit] = useState<boolean | null>(false);
    const { handleContact, error: contactError } = useHandleContact();

    const {
        register,
        handleSubmit,
        setFocus,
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
                <Button className="h-8.5 hover mt-2">
                    <UserPlus2 />
                    {title}
                </Button>
            } />
            <DrawerContent initialFocus={() => document.getElementById("first-name")}>
                <DrawerHeader>
                    <DrawerTitle className="ext-center text-2xl font-semibold text-gray-900 dark:text-white">{context}</DrawerTitle>
                </DrawerHeader>
                <form onSubmit={onSubmit} noValidate>
                    <div className="flex-1 p-4">
                        <FieldGroup>
                            {/* First Name */}
                            <Field className="has-[input:invalid]:border-pink-500 has-[input:focus]:border-sky-500">
                                <FieldLabel
                                    className="after:text-red-500 after:content-['*']"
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
                                    <p className="mt-1 text-sm text-red-500">
                                        Field required
                                    </p>
                                )}
                            </Field>

                            {/* Last Name */}
                            <Field className="has-[input:invalid]:border-pink-500 has-[input:focus]:border-sky-500">
                                <FieldLabel htmlFor="last-name">Last Name</FieldLabel>
                                <Input
                                    id="last-name"
                                    className="peer"
                                    placeholder="Last name (optional)"
                                    required
                                    {...register("lastName", { required: true })}
                                />
                                {errors.lastName && (
                                    <p className="mt-1 text-sm text-red-500">
                                        Field required
                                    </p>
                                )}
                            </Field>

                            {/* Phone wire through the same way */}
                            <PhoneInputButton
                                submited={submited}
                                register={register}
                                name="phone"
                                error={errors.phone}
                            />
                        </FieldGroup>
                    </div>

                    <DrawerFooter>
                        {contactError && (
                            <p className="text-sm text-red-500" role="alert">
                                {contactError}
                            </p>
                        )}
                        {errors.root && (
                            <p className="text-sm text-red-500" role="alert">
                                {errors.root.message}
                            </p>
                        )}
                        <Button className="h-8.5" disabled={isSubmitting}>
                            {isSubmitting ? "Creating…" : "Create Contact"}
                        </Button>
                    </DrawerFooter>
                </form>
            </DrawerContent>
        </>
    );
}
