import type { Dispatch, SetStateAction } from "react"
import { ContactInfo, MessageContext, UserInfo, UserSidebarData } from "./interfaces"

export type ChatContextValue = {
    selectedContact: UserSidebarData | null
    setSelectedContact: Dispatch<SetStateAction<UserSidebarData | null>>
    status: "Online" | "Offline"
    messages: MessageContext[]
    sendMessage: (text: string) => void
    loadMore: () => void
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

export type useMessagesProps = {
    toUserId: string | null
}

export type UserContextValue = {
  data: UserInfo
  loading: boolean
  error: string
  refresh: () => void
}
