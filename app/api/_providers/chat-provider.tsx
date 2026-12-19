"use client"

import React, { useContext } from "react"
import { createContext } from "react"
import useRoomConnection from "@/app/api/_lib/websockets/room-connections"
import { ChatContextValue } from "@/components/types/providerTypes"
import { UserSidebarData } from "@/components/types/interfaces"
import { useUserContactInfo } from "./contact-provider"

const ChatContext = createContext<ChatContextValue | null>(null)

// Deep link from "add contact": /chat?contact=<E.164>. Read through
// `useSyncExternalStore` so the URL is an external store instead of mirrored
// into state by an effect.
function subscribeToLocation(onChange: () => void) {
  window.addEventListener("popstate", onChange)
  return () => window.removeEventListener("popstate", onChange)
}

function getContactParam() {
  if (typeof window === "undefined") return null
  return new URLSearchParams(window.location.search).get("contact")
}

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [selectedContact, setSelectedContact] =
    React.useState<UserSidebarData | null>(null)
  const { userContactInfo } = useUserContactInfo()
  const contactNumber = React.useSyncExternalStore(
    subscribeToLocation,
    getContactParam,
    () => null,
  )

  // The number in the URL is resolved through the contact list because
  // `contactId` is the other user's id, which is what the socket's `toUserId`
  // expects. The contact list is refreshed right after a contact is added, so
  // this becomes available without any state syncing.
  const deepLinkedContact = React.useMemo<UserSidebarData | null>(() => {
    if (!contactNumber || !userContactInfo) return null

    const match = userContactInfo.find(
      (contact) => contact.number === contactNumber,
    )
    if (!match) return null

    return {
      toUserId: match.contactId,
      toUsername: match.username,
      toUserAvatar: match.avatar,
      lastMessage: "",
      lastMessageAt: new Date().toISOString(),
    }
  }, [contactNumber, userContactInfo])

  // A manual pick always wins over the deep link.
  const activeContact = selectedContact ?? deepLinkedContact

  const { messages, sendMessage, connection, loadMore, refreshMessages, loadingMore, hasMore } =
    useRoomConnection({
      toUserId: activeContact?.toUserId ?? null,
    })
  const [historyRefreshKey, setHistoryRefreshKey] = React.useState(0)

  // Both message sources must drop the old rows after clear/delete chat: the
  // live WebSocket list and the separately paged HTTP history.
  const refreshConversation = React.useCallback(() => {
    refreshMessages()
    setHistoryRefreshKey((n) => n + 1)
  }, [refreshMessages])

  return (
    <ChatContext.Provider
      value={{
        selectedContact: activeContact,
        setSelectedContact,
        connection,
        messages,
        sendMessage,
        loadMore,
        refreshMessages: refreshConversation,
        historyRefreshKey,
        loadingMore,
        hasMore,
      }}
    >
      {children}
    </ChatContext.Provider>
  )
}

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
};
