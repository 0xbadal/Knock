/**
 * @Note From room-connections.tsx
 */
export type RoomConnectionProps = { toUserId: string | null }

export type MessageProps = {
    text?: string;
    files?: FileList | File[];
    form?: FormData;
    userId: string | null;
}

export type UploadedFileProps = {
    id?: string;
    from?: string;
    filePath?: string;
    file?: string[];
    succeed?: boolean;
}
