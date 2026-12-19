"use client"

import React, { useContext } from "react"
import { createContext } from "react"
import useRoomConnection from "@/app/api/_lib/websockets/room-connections"
import { ChatContextValue } from "@/components/types/providerTypes"
import { UserSidebarData } from "@/components/types/interfaces"
import type { UserRealtimeEvent } from "@/app/api/_lib/interfaces"
import { useSidebarDataProvider } from "./sidebar-provider"
import { useUserContactInfo } from "./contact-provider"

/**
 * @dev Helper function to connect room-Connection (websocket) to user interface (UI) 
 * to establish websocket connection between server to client vice-versa.
 */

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
  const { userContactInfo, refresh: refreshContacts } = useUserContactInfo()
  const { refresh: refreshSidebar } = useSidebarDataProvider()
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
      unreadCount: 0,
    }
  }, [contactNumber, userContactInfo])

  // A manual pick always wins over the deep link, but only while that contact
  // is still in the contact list. Deleting a chat removes the contact row, so
  // this closes the conversation as soon as the refreshed list arrives (or
  // immediately when the delete handler clears the selection).
  const [trackedContacts, setTrackedContacts] = React.useState(userContactInfo)
  if (userContactInfo !== trackedContacts) {
    setTrackedContacts(userContactInfo)
    if (
      userContactInfo &&
      selectedContact &&
      !userContactInfo.some((contact) => contact.contactId === selectedContact.toUserId)
    ) {
      setSelectedContact(null)
    }
  }

  const selectedStillSaved = selectedContact
    ? !userContactInfo ||
      userContactInfo.some((contact) => contact.contactId === selectedContact.toUserId)
    : false
  const activeContact = (selectedStillSaved ? selectedContact : null) ?? deepLinkedContact

  // The socket stays open with no conversation selected so user-scoped events
  // (invite accepted, message in another room) refresh the lists live.
  const handleUserEvent = React.useCallback((event: UserRealtimeEvent) => {
    if (event.type === "contacts_changed") {
      refreshContacts()
      refreshSidebar()
      return
    }
    if (event.type === "inbox_updated") {
      refreshSidebar()
    }
  }, [refreshContacts, refreshSidebar])

  const { messages, sendMessage, connection, loadMore, refreshMessages, loadingMore, hasMore } =
    useRoomConnection({
      toUserId: activeContact?.toUserId ?? null,
      onUserEvent: handleUserEvent,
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
