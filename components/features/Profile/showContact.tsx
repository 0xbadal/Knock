"use client"

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@/components/ui/avatar"
import { useIsMobile } from "@/hooks/use-mobile";
import "react-phone-number-input/style.css";
import { Search } from "lucide-react";
import { useUserContactInfo } from "../../../app/api/_providers/contact-provider";

type ShowAddedContactsProps = {
    connected: boolean;
}

export function ShowAddedContacts({connected}: ShowAddedContactsProps) {
    const { userContactInfo, connection, refresh } = useUserContactInfo();
    const isMobile = useIsMobile();

    if (isMobile) {
        return (
            <>
                {connection
                    ? <div className="text-2xl font-black text-black">Connected</div>
                    : <div className="text-2xl font-black text-black">Connecting...</div>
                }
                <div className="m-4 p-4">
                    <Search />
                    <input placeholder="Search Contacts" />
                </div>
                <div className="m-4">
                    <button className="m-4 text-left">Invite Friends</button>
                    <button className="m-4 text-left">Recent Calls</button>
                </div>
                <div className="m-4">
                    <label className="text-blue-500 font-bold">Sorted by last seen time</label>
                    <DropdownMenu>
                        <DropdownMenuTrigger render={
                            <Avatar>
                                <AvatarImage src={userContactInfo?.avatar} alt="shadcn" />
                                <AvatarFallback>N</AvatarFallback>
                            </Avatar>
                        } />
                        <DropdownMenuContent className="w-32 text-black font-bold">
                            {userContactInfo?.username}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </>
        );
    }

    return (
        <>
        </>
    );
}
