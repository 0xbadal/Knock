"use client"

import { MessageDemo } from "@/components/layout/message-layout";
import SidebarLayout from "@/components/layout/sidebar-layout";

export default function Chat() {
    return (
        <SidebarLayout>
            <MessageDemo />
        </SidebarLayout>
    )
}
