import type { Dispatch, SetStateAction } from "react"
import { ContactInfo, MessageContext, UserInfo, UserSidebarData } from "./interfaces"
import type { SendMessage } from "@/components/features/Message/interfaces"

export type ChatContextValue = {
    selectedContact: UserSidebarData | null
    setSelectedContact: Dispatch<SetStateAction<UserSidebarData | null>>
    connection: boolean
    messages: MessageContext[]
    sendMessage: SendMessage
    loadMore: () => void
    refreshMessages: () => void
    // Bumped whenever the conversation is cleared/deleted so the HTTP history
    // hook reloads its first page too (not just the live WebSocket list).
    historyRefreshKey: number
    loadingHistory: boolean
    loadingMore: boolean
    hasMore: boolean
}

export type UserContactInfoContext = {
    userContactInfo: ContactInfo[] | undefined;
    connection: boolean;
    loading: boolean;
    error: string;
    refresh: () => void;
}

export type UserContextValue = {
  data: UserInfo | undefined
  loading: boolean
  error: string
  refresh: () => void
}
