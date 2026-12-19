"use client"

import React, { useContext } from "react"
import { createContext } from "react"
import useRoomConnection from "@/app/api/_lib/websockets/room-connections"
import { ChatContextValue } from "@/components/types/providerTypes"
import { UserSidebarData } from "@/components/types/interfaces"
import type { UserRealtimeEvent } from "@/app/api/_lib/interfaces"
import { useSidebarDataProvider } from "./sidebar-provider"
import { useUserContactInfo } from "./contact-provider"
import { useUser } from "./user-provider"
import { useHistoryMessages } from "./message-provider"
import { mergeMessagesByTimestamp, removeLocalMessages } from "@/app/api/_lib/websockets/local-messages"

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

  const { data: userData } = useUser()
  const [historyRefreshKey, setHistoryRefreshKey] = React.useState(0)

  const {
    messages: liveMessages,
    sendMessage,
    connection,
    refreshMessages: resetLiveMessages,
  } = useRoomConnection({
    toUserId: activeContact?.toUserId ?? null,
    onUserEvent: handleUserEvent,
  })

  // History is paged over HTTP; live messages still arrive over WebSocket.
  // Merge both sources by timestamp/id so live/local rows and paged history
  // form one conversation timeline.
  const {
    historyMessages,
    loadingHistory,
    loadingMore,
    hasMore,
    loadMore,
  } = useHistoryMessages(activeContact?.toUserId ?? null, historyRefreshKey)

  const messages = React.useMemo(
    () => mergeMessagesByTimestamp(liveMessages, historyMessages?.messages ?? []),
    [liveMessages, historyMessages],
  )

  // A history row proves the message reached the server, so drop any matching
  // optimistic local-only copy from this device.
  React.useEffect(() => {
    const viewerId = userData?.userId
    const peerId = activeContact?.toUserId
    const rows = historyMessages?.messages
    if (!viewerId || !peerId || !rows?.length) return
    removeLocalMessages(viewerId, peerId, rows.map((row) => row.id))
  }, [historyMessages, activeContact?.toUserId, userData?.userId])

  // Reconnects can miss live frames while the socket is down; refresh the
  // newest HTTP page once the socket comes back.
  const connectedOnceRef = React.useRef(false)
  const disconnectedRef = React.useRef(false)
  React.useEffect(() => {
    if (connection) {
      if (connectedOnceRef.current && disconnectedRef.current) {
        setHistoryRefreshKey((key) => key + 1)
      }
      connectedOnceRef.current = true
      disconnectedRef.current = false
    } else if (connectedOnceRef.current) {
      disconnectedRef.current = true
    }
  }, [connection])

  // Clear/delete chat drops both the live rows and the paged HTTP history.
  const refreshConversation = React.useCallback(() => {
    resetLiveMessages()
    setHistoryRefreshKey((n) => n + 1)
  }, [resetLiveMessages])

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
        loadingHistory,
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
