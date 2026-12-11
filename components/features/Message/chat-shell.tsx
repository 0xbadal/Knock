"use client"

import React, { useEffect, useState } from "react"
import { useUser } from "@/app/api/_providers/user-provider"
import { useChat } from "@/app/api/_providers/chat-provider"
import { SidebarShell } from "../ChatSidebar/sidebar-shell"
import { MessageLayout } from "./messageLayout"
import { useUserContactInfo } from "@/app/api/_providers/contact-provider"

export function ChatShell() {
  const { data: userData } = useUser()
  const { selectedContact, messages, sendMessage, connection, loadMore, loadingMore } = useChat()
  const [reactions, setReactions] = React.useState<Record<string, string[]>>({})
  // Shows user connection (internet) state
  const [isConnected, setIsConnected] = useState(true);
  const [mounted, setMounted] = useState(false);
  // Shows whether other users has open connection
  const status = connection ? "Online" : "Offline"
  const { userContactInfo } = useUserContactInfo()
  // Resolve the contact that is actually open (deep-linked or picked) so the
  // avatar initials belong to this conversation, not just the first contact.
  const contactName =
    userContactInfo?.find(
      (contact) => contact.contactId === selectedContact?.toUserId,
    ) ?? null;

  useEffect(() => {
    setIsConnected(navigator.onLine);
    setMounted(true)

    const updateStatus = () => setIsConnected(navigator.onLine);

    window.addEventListener('offline', updateStatus);
    window.addEventListener('online', updateStatus);

    return () => {
      window.removeEventListener('offline', updateStatus);
      window.removeEventListener('online', updateStatus);
    };
  }, []);

  if (!mounted) return null; // render nothing until client is ready

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-chat">
      
     <SidebarShell />

      {selectedContact &&
        <div className="flex min-h-0 min-w-0 flex-1 flex-col py-3 pr-3">
          <MessageLayout
            userData={userData}
            messages={messages}
            sendMessage={sendMessage}
            toUserId={selectedContact?.toUserId ?? null}
            reactions={reactions}
            setReactions={setReactions}
            loadMore={loadMore}
            loadingMore={loadingMore}
            contactInfo={contactName}
          />
        </div>
      }

    </div>
  );
}
