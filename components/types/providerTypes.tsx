import type { Dispatch, SetStateAction } from "react"
import { ContactInfo, MessageContext, UserInfo, UserSidebarData } from "./interfaces"
import type { SendMessage } from "@/components/features/Message/interfaces"
import { UploadedFileProps } from "@/app/api/_lib/interfaces"

export type ChatContextValue = {
    selectedContact: UserSidebarData | null
    setSelectedContact: Dispatch<SetStateAction<UserSidebarData | null>>
    connection: boolean
    messages: MessageContext[]
    sendMessage: SendMessage
    uploadedFiles: UploadedFileProps[]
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
