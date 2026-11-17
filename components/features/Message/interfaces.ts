import { ContactInfo, MessageContext, UserInfo } from "@/components/types/interfaces";
import { Dispatch, RefObject, SetStateAction } from "react";

/**
 * @Note emoji-picker interface
 */
export type EmojiPickerProps = {
  mode?: "reaction" | "input";
  align?: "start" | "end";
  onEmojiSelect?: (emoji: string) => void;
  reactions?: string[];
  onReactionChange?: (reactions: string[]) => void;
  /** Optional. Omit to let the picker manage its own open state. */
  open?: boolean;
  setOpen?: Dispatch<SetStateAction<boolean>>;
};

/**
 * MessageLayout interface
 */
export type MessageLayoutProps = { 
    userData: UserInfo | undefined,
    messages: MessageContext[],
    sendMessage: (text: string, file: File, record: FormData) => void,
    toUserId: string | null,
    reactions: Record<string, string[]>,
    setReactions: React.Dispatch<React.SetStateAction<Record<string, string[]>>>,
    loadMore: () => void,
    loadingMore: boolean | null,
    status: string | null,
    contactInfo: ContactInfo | null,
}

export type Attachment = {
    file: File;
    /** Object URL, only for images (only images are accepted). */
    url?: string;
};

// Voice recorder props
export type VoiceRecorderProps = {
  onRecorded: (blob: Blob) => void;
  recording: boolean | null;
  setRecording: Dispatch<SetStateAction<boolean | null>>;
  recorderRef: RefObject<MediaRecorder | null>;
}

export type ChatInputProps = {
  onSend: (text: string, files?: File[], form?: FormData) => void;
};

// voice preview props
export type RecordingPreviewProps = {
  blob: Blob;
  onRemove: () => void;
}
