"use client"

import React from "react"
import { MessageLayout } from "./messageLayout"
import { useUser } from "@/app/api/_providers/user-provider"
import { useChat } from "@/app/api/_providers/chat-provider"
import { useSidebarDataProvider } from "@/app/api/_providers/sidebar-provider"
import { sidebarIcons } from "@/components/types/icons"
import { useSidebar } from "@/components/ui/sidebar"
import { NavItem } from "@/components/types/interfaces"
import { MessageSidebar } from "./messageSidebar"

export function ChatShell() {
  const { data: userData } = useUser()
  const { selectedContact, setSelectedContact, messages, sendMessage, status, connection, loadMore, loadingMore } = useChat()
  const { loading: sidebarLoading, error: SidebarError, data: userSidebarData, refresh } = useSidebarDataProvider();
  const [activeItem, setActiveItem] = React.useState<NavItem>(sidebarIcons.navMain[0]);
  const [reactions, setReactions] = React.useState<Record<string, string[]>>({})
  const { setOpen } = useSidebar();

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <MessageSidebar
        selectedContact={selectedContact}
        onSelectContact={setSelectedContact}
        userData={userData}
        userSidebarData={userSidebarData}
        sidebarLoading={sidebarLoading}
        activeItem={activeItem}
        setActiveItem={setActiveItem}
        setOpen={setOpen}
        status={status}
        connection={connection}
      />

      {selectedContact &&
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <MessageLayout
            userData={userData}
            messages={messages}
            sendMessage={sendMessage}
            toUserId={selectedContact?.toUserId ?? null}
            reactions={reactions}
            setReactions={setReactions}
            loadMore={loadMore}
            loadingMore={loadingMore}
          />
        </div>
      }
    </div>
  );
}
