/**
 * @Note From room-connections.tsx
 */
export type UserRealtimeEvent =
  | {
      type: "inbox_updated"
      roomId?: string
      peerId?: string | null
      from?: string
      seq?: number
      timestamp?: number
    }
  | {
      type: "contacts_changed"
      roomId?: string
      peerId?: string | null
    }

export type RoomConnectionProps = {
  toUserId: string | null
  onUserEvent?: (event: UserRealtimeEvent) => void
}

export type MessageProps = {
    text?: string;
    files?: FileList | File[];
    form?: FormData;
    userId: string | null;
}

export type UploadedFileProps = {
    mediaId: string;
    mimeType: string;
    size: number;
    fileName: string;
    fileUrl: string;
    thumbUrl: string;
}

export interface MessageContext {
  id: string;
  from: string;
  text?: string;
  file?: UploadedFileProps;
  record?: FormData;
  seq: number;
  createdAt: string;
}
