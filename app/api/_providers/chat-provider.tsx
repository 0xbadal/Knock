"use client"

import React, { useContext } from "react"
import { createContext } from "react"
import useRoomConnection from "@/app/api/_lib/room-connections"
import { ChatContextValue } from "@/components/types/providerTypes"
import { UserSidebarData } from "@/components/types/interfaces"

const ChatContext = createContext<ChatContextValue | null>(null)

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [selectedContact, setSelectedContact] =
    React.useState<UserSidebarData | null>(null)

  const { messages, sendMessage, connection, loadMore, loadingMore, hasMore } =
    useRoomConnection({
      toUserId: selectedContact?.toUserId ?? null,
    })

  const status = connection ? "Online" : "Offline"

  return (
    <ChatContext.Provider
      value={{
        selectedContact,
        setSelectedContact,
        status,
        connection,
        messages,
        sendMessage,
        loadMore,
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
