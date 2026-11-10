import {
  Dispatch,
  SetStateAction,
  RefObject,
} from "react";

export type Attachment = {
    file: File;
    /** Object URL, only for images (only images are accepted). */
    url?: string;
};

export type ChatInputProps = {
  onSend: (text: string, files?: File[], form?: FormData) => void;
};

// Voice recorder props
export type VoiceRecorderProps = {
  onRecorded: (blob: Blob) => void;
  recording: boolean | null;
  setRecording: Dispatch<SetStateAction<boolean | null>>;
  recorderRef: RefObject<MediaRecorder | null>;
}

// voice preview props
export type RecordingPreviewProps = {
  blob: Blob;
  onRemove: () => void;
}
