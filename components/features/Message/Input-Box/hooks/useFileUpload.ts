"use client"

import { Attachment } from '@/components/features/Message/Input-Box/interface';
import { isAcceptedFile, PREVIEWABLE } from '../file-upload';
import { useState, type ChangeEvent, type DragEvent } from 'react'

const revokeUrl = (attachment: Attachment) => {
    if (attachment.url) URL.revokeObjectURL(attachment.url);
};

function useFileUpload() {
    // upload file realted fields
    const [attachments, setAttachments] = useState<Attachment[]>([]);
    const [dragging, setDragging] = useState(false);
    // PREVIEWABLE gates blob-URL creation, not acceptability only embeds need
    // a URL (see FileUploadPreview). Everything else uploads fine as-is.
    const addFiles = (incoming: FileList | File[]) => {
        // works for pdf, video, audio, etc.
        const next = Array.from(incoming).map((file) => ({
            file,
            url: PREVIEWABLE.test(file.type) ? URL.createObjectURL(file) : undefined,
        }));
        if (next.length === 0) return;
        setAttachments((prev) => [...prev, ...next]);
    };

    const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files?.length) addFiles(e.target.files);
        e.target.value = ""; // allow re-selecting the same file
    };

    const removeAttachment = (index: number) => {
        setAttachments((prev) => {
            const target = prev[index];
            if (target) revokeUrl(target);
            return prev.filter((_, i) => i !== index);
        });
    };

    const clearAttachments = () => {
        setAttachments((prev) => {
            prev.forEach(revokeUrl);
            return [];
        });
    };

    // --- Drag & drop, filtered with the same rules as the input's `accept` ---
    const handleDragOver = (e: DragEvent<HTMLFormElement>) => {
        e.preventDefault();
        setDragging(true);
    };

    const handleDragLeave = (e: DragEvent<HTMLFormElement>) => {
        // Ignore leave events caused by moving between child elements.
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setDragging(false);
    };

    const handleDrop = (e: DragEvent<HTMLFormElement>) => {
        e.preventDefault();
        setDragging(false);
        const dropped = Array.from(e.dataTransfer.files).filter(isAcceptedFile);
        if (dropped.length) addFiles(dropped);
    };

    return {
        attachments,
        dragging,
        addFiles,
        handleFileUpload,
        removeAttachment,
        clearAttachments,
        handleDragOver,
        handleDragLeave,
        handleDrop,
    }
}

export default useFileUpload
