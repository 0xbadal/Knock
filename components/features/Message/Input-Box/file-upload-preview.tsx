import { Attachment } from '@/components/features/Message/Input-Box/interface';
import { FileText, Music, X } from 'lucide-react';
import Image from 'next/image';
import ReactPlayer from 'react-player'
import { fileExtension, formatBytes } from './file-upload';

type FileUploadPreviewProps = {
    attachments: Attachment[];
    removeAttachment: (index: number) => void;
}

type Kind = "image" | "video" | "pdf" | "audio" | "file";

const kindOf = (file: File): Kind => {
    if (file.type.startsWith("image/")) return "image";
    if (file.type.startsWith("video/")) return "video";
    if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return "pdf";
    if (file.type.startsWith("audio/")) return "audio";
    return "file";
};

const TILE_TONES: Record<"pdf" | "audio" | "file", string> = {
    pdf: "bg-destructive/10 text-destructive ring-destructive/20",
    audio: "bg-accent text-accent-foreground ring-transparent",
    file: "bg-muted text-muted-foreground ring-transparent",
};

function AttachmentThumb({ att }: { att: Attachment }) {
    const kind = kindOf(att.file);
    const ext = fileExtension(att.file.name);
    const tone = kind === "pdf" || kind === "audio" ? TILE_TONES[kind] : TILE_TONES.file;

    // --- Inline previews: these draw a real frame from the blob URL ---
    if (kind === "image" && att.url) {
        return (
            <Image
                src={att.url}
                alt=""
                unoptimized
                width={36}
                height={36}
                className="h-9 w-9 shrink-0 rounded-lg object-cover"
            />
        );
    }

    if (kind === "video" && att.url) {
        <ReactPlayer />
        return (
            <video
                src={att.url}
                muted
                playsInline
                preload="metadata"
                className="h-9 w-14 shrink-0 rounded-lg bg-black object-cover"
                onLoadedMetadata={(e) => {
                    // `preload="metadata"` decodes no frame on its own, so the
                    // tile would stay black nudge the playhead to force one.
                    const video = e.currentTarget;
                    if (isFinite(video.duration) && video.duration > 0.2) {
                        video.currentTime = 0.1;
                    }
                }}
            />
        );
    }

    // --- Type tiles: PDF / audio / documents can't be read at 36px tall, so
    //     show a labelled tile instead of an unreadable embed ---
    return (
        <span
            className={`flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 ring-1 ring-inset ${tone}`}
        >
            {kind === "audio" ? <Music size={14} /> : <FileText size={14} />}
            <span className="text-[9px] font-bold uppercase tracking-wide">
                {ext}
            </span>
        </span>
    );
}

export function FileUploadPreview({ attachments, removeAttachment }: FileUploadPreviewProps) {
    const hasAttachments = attachments.length > 0;

    return (
        <>
            {hasAttachments && (
                <div className="flex flex-wrap gap-2">
                    {attachments.map((att, index) => (
                        <div
                            key={`${att.file.name}-${att.file.lastModified}-${index}`}
                            className="
                                flex items-center gap-2
                                rounded-xl border border-border bg-card
                                py-1.5 pl-1.5 pr-1.5
                                shadow-sm
                            "
                        >
                            <AttachmentThumb att={att} />

                            <span className="flex min-w-0 flex-col">
                                <span className="max-w-[140px] truncate text-xs font-medium text-foreground">
                                    {att.file.name}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                    {formatBytes(att.file.size)}
                                </span>
                            </span>

                            <button
                                type="button"
                                onClick={() => removeAttachment(index)}
                                aria-label={`Remove ${att.file.name}`}
                                className="
                                    flex h-6 w-6 shrink-0 items-center justify-center
                                    rounded-md text-muted-foreground
                                    transition-all duration-200
                                    hover:bg-destructive/10 hover:text-destructive active:scale-90
                                    focus:outline-none focus:ring-2 focus:ring-destructive/60
                                "
                            >
                                <X size={13} />
                            </button>
                        </div>
                    ))}
                </div>
            )}
        </>
    );
}
