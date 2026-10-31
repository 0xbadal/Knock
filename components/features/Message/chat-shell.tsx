"use client"

import React from "react"
import { UserSidebarData } from "@/components/types/interfaces"
import { MessageLayout } from "./messages"
import { MessageSidebar } from "./messageSidebar"

export function ChatShell() {
  const [selectedContact, setSelectedContact] =
    React.useState<UserSidebarData | null>(null)

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <MessageSidebar
        selectedContact={selectedContact}
        onSelectContact={setSelectedContact}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <MessageLayout contactId={selectedContact?.toUserId ?? null} />
      </div>
    </div>
  );
}
