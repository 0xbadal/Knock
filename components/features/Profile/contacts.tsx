"use client"

import { Drawer } from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { UserPlus2 } from "lucide-react";
import { useState } from "react";
import type { ContactButtonSubmit } from "@/components/types/interfaces";
import { AddContact } from "./addContact";
import { useUserContactInfo } from "@/app/api/_providers/contact-provider";
import { ShowAddedContacts } from "./showContact";

/**
 * 
 * @dev The main function to let the users add and see the contact list.
 */
export function Contacts({ title, context }: ContactButtonSubmit) {
    const [open, setOpen] = useState(false);
    const isMobile = useIsMobile();
    const { userContactInfo, refresh } = useUserContactInfo();
    const contacts = userContactInfo ?? [];
    const contactExist = contacts.length > 0;

    if (!contactExist) {
        return (
            <>
                {/* If there are no contacts in user contact list */}
                <div className="flex flex-1 flex-col items-center justify-center gap-1 p-6 text-center">
                    <h1 className="text-2xl text-foreground">Add Contacts</h1>
                    <p className="text-muted-foreground p-1">
                        You have no contacts on Knock yet.<br />
                    </p>
                    <span className="text-muted-foreground">
                        <pre /> How about adding them?
                    </span>
                    <Drawer
                        showSwipeHandle={isMobile}
                        swipeDirection={isMobile ? "down" : "left"}
                        open={open}
                        onOpenChange={setOpen}
                    >
                        <AddContact title={title} context={context} refresh={refresh} />
                    </Drawer >
                </div>
            </>
        );
    }

    return (
        <>
            {/* If there are contacts in user contact list, then show them to user */}
            <div className="flex min-h-0 flex-1 flex-col p-4 md:p-8">
                <Drawer
                    showSwipeHandle={isMobile}
                    swipeDirection={isMobile ? "down" : "left"}
                    open={open}
                    onOpenChange={setOpen}
                >
                    <ShowAddedContacts
                        contacts={contacts}
                        addContact={
                            <AddContact
                                title={title}
                                context={context}
                                refresh={refresh}
                                trigger={
                                    <Button className="h-10 gap-2 rounded-xl px-4">
                                        <UserPlus2 />
                                        {title}
                                    </Button>
                                }
                            />
                        }
                    />
                </Drawer>
            </div>
        </>
    );
}
