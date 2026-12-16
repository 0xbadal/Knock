"use client"

import { Button } from "@/components/ui/button"
import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/components/ui/drawer"
import {
    ChevronLeft,
    Download,
    FileText,
    Images,
    Loader2,
    Music,
    Play,
    Video,
    X,
} from "lucide-react";
import { Dispatch, SetStateAction, ReactNode, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { TabBar } from "./tabBar"
import {
    useContactMediaData,
    type ContactMediaItem,
} from "../../../../app/api/_providers/media-provider";
import { retriveMedia } from "@/app/api/_lib/nodejs/upload-file";
import { useUserContactInfo } from "@/app/api/_providers/contact-provider";

type MediaViewerProps = {
    isMobile: boolean;
    swipeDirection: SwipeDirection;
    open: boolean;
    onOpenChange: Dispatch<SetStateAction<boolean>>;
    /** The contact whose media should be shown (defaults to the first one). */
    contactId?: string;
}

type SwipeDirection = "left" | "right" | "up" | "down";
type Tab = "Media" | "Links" | "Docs";

const isImage = (mime: string) => mime.startsWith("image/");
const isVideo = (mime: string) => mime.startsWith("video/");
const isAudio = (mime: string) => mime.startsWith("audio/");

function formatBytes(bytes: number) {
    if (!Number.isFinite(bytes) || bytes <= 0) return "";
    const units = ["B", "KB", "MB", "GB"];
    const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function dateLabel(iso: string) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "Older";

    const startOf = (d: Date) =>
        new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const diff = Math.round((startOf(new Date()) - startOf(date)) / 86_400_000);

    if (diff <= 0) return "Today";
    if (diff === 1) return "Yesterday";
    return date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

/**
 * @dev This viewer is used to render, media files such as images, videos, and docs.
 * @dev This is being used inside navbarContactInfo function "media, link, and docs" button.
 */
export function MediaViewer({ open, onOpenChange, swipeDirection, contactId }: MediaViewerProps) {
    const [active, setActive] = useState<Tab>("Media");
    const [selected, setSelected] = useState<ContactMediaItem | null>(null);
    const { userContactInfo } = useUserContactInfo();
    const firstContact = userContactInfo?.find((user) => user.contactId);
    const activeContactId = contactId ?? firstContact?.contactId;
    const { error, loading, userContactMediaData } = useContactMediaData(activeContactId);

    const mediaFiles = useMemo(() => userContactMediaData ?? [], [userContactMediaData]);
    const mediaItems = useMemo(
        () => mediaFiles.filter((item) => item.mediaType === "media"),
        [mediaFiles],
    );
    const docItems = useMemo(
        () => mediaFiles.filter((item) => item.mediaType === "docs"),
        [mediaFiles],
    );

    // Group thumbnails by day, newest first (the server already sorts).
    const groups = useMemo(() => {
        const map = new Map<string, ContactMediaItem[]>();
        for (const item of mediaItems) {
            const label = dateLabel(item.createdAt);
            const list = map.get(label);
            if (list) list.push(item);
            else map.set(label, [item]);
        }
        return [...map.entries()];
    }, [mediaItems]);

    // Closing the drawer also closes the lightbox (and stops any playback).
    const handleOpenChange: Dispatch<SetStateAction<boolean>> = (next) => {
        const value = typeof next === "function" ? next(open) : next;
        if (!value) setSelected(null);
        onOpenChange(next);
    };

    return (
        <Drawer open={open} onOpenChange={handleOpenChange} swipeDirection={swipeDirection}>
            <DrawerTrigger render={
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Close contact info"
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                >
                    <Images />
                </Button>
            } />
            <DrawerContent className="max-md:w-full max-md:max-w-full">
                <DrawerHeader className="flex flex-row items-center gap-1 px-3 py-2">
                    <DrawerClose
                        render={
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label="Close contact info"
                                className="shrink-0 text-muted-foreground hover:text-foreground"
                            >
                                <ChevronLeft />
                            </Button>
                        }
                    />
                    <div className="flex flex-col">
                        <DrawerTitle>Media, links, and docs</DrawerTitle>
                        <DrawerDescription>View the world of memories</DrawerDescription>
                    </div>
                </DrawerHeader>

                {/* Tab bar (pass active + setActive) */}
                <TabBar active={active} onTabChange={setActive} />

                {/* Content area */}
                <div className="relative min-h-0 flex-1 overflow-y-auto px-4 py-3">
                    <div className={active === "Media" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        {loading ? (
                            <SkeletonGrid />
                        ) : error ? (
                            <EmptyState
                                icon={<FileText />}
                                title="Couldn't load media"
                                description={error}
                            />
                        ) : mediaItems.length === 0 ? (
                            <EmptyState
                                icon={<Images />}
                                title="No Media"
                                description="Media shared in this chat appear here"
                            />
                        ) : (
                            <div className="space-y-5 pb-6">
                                {groups.map(([label, items]) => (
                                    <section key={label}>
                                        <h3 className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                                            {label}
                                        </h3>
                                        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                                            {items.map((item) => (
                                                <MediaThumb
                                                    key={item.mediaId}
                                                    item={item}
                                                    onOpen={() => setSelected(item)}
                                                />
                                            ))}
                                        </div>
                                    </section>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className={active === "Links" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        <EmptyState
                            icon={<FileText />}
                            title="No Links"
                            description="Links shared in this chat appear here"
                        />
                    </div>

                    <div className={active === "Docs" ? "animate-in fade-in slide-in-from-bottom-1 duration-200" : "hidden"}>
                        {docItems.length === 0 ? (
                            <EmptyState
                                icon={<FileText />}
                                title="No Docs"
                                description="Docs shared in this chat appear here"
                            />
                        ) : (
                            <div className="space-y-1 pb-6">
                                {docItems.map((item) => (
                                    <a
                                        key={item.mediaId}
                                        href={item.fileUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                                    >
                                        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors group-hover:text-foreground">
                                            <FileText className="size-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm">{item.name}</span>
                                            <span className="block text-xs text-muted-foreground">
                                                {formatBytes(item.size)}
                                            </span>
                                        </span>
                                        <Download className="size-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                                    </a>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </DrawerContent>

            {/* Clicking a thumbnail fetches the real file and renders it in the
                matching player. Portaled above the drawer. */}
            {selected && (
                <MediaLightbox
                    key={selected.mediaId}
                    item={selected}
                    onClose={() => setSelected(null)}
                />
            )}
        </Drawer>
    );
}

/**
 * One square thumbnail in the media grid. Images and videos show their
 * server-generated thumbnail; audio and docs fall back to an icon. Hovering
 * scales the artwork and fades in the overlay + file name.
 */
function MediaThumb({ item, onOpen }: { item: ContactMediaItem; onOpen: () => void }) {
    const [thumbFailed, setThumbFailed] = useState(false);
    const hasThumb = Boolean(item.thumbUrl) && !thumbFailed
        && (isImage(item.mimeType) || isVideo(item.mimeType));
    const playable = isVideo(item.mimeType) || isAudio(item.mimeType);

    return (
        <button
            type="button"
            onClick={onOpen}
            title={item.name}
            className="group relative aspect-square overflow-hidden rounded-lg bg-muted outline-none ring-offset-2 ring-offset-background transition-shadow focus-visible:ring-2 focus-visible:ring-ring"
        >
            {hasThumb ? (
                // The thumbnail route is cookie-authenticated, so a plain <img>
                // (which sends cookies) is used instead of next/image.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={item.thumbUrl}
                    alt={item.name}
                    loading="lazy"
                    onError={() => setThumbFailed(true)}
                    className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-110"
                />
            ) : (
                <span className="flex size-full flex-col items-center justify-center gap-1 bg-gradient-to-br from-muted to-muted-foreground/20 text-muted-foreground transition-transform duration-300 group-hover:scale-105">
                    {isAudio(item.mimeType)
                        ? <Music className="size-6" />
                        : isVideo(item.mimeType)
                            ? <Video className="size-6" />
                            : <FileText className="size-6" />}
                </span>
            )}

            {/* Hover wash */}
            <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

            {playable && (
                <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <span className="flex size-10 items-center justify-center rounded-full bg-black/55 text-white shadow-lg backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
                        <Play className="size-4 translate-x-px fill-current" />
                    </span>
                </span>
            )}

            <span className="pointer-events-none absolute inset-x-0 bottom-0 truncate px-2 pb-1.5 text-left text-[10px] font-medium text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                {item.name}
            </span>
        </button>
    );
}

/**
 * Full-screen viewer. Fetches the real file on mount (the grid only has the
 * thumbnail) and renders an image, video or audio player based on the mime type.
 */
function MediaLightbox({ item, onClose }: { item: ContactMediaItem; onClose: () => void }) {
    const [src, setSrc] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let alive = true;

        retriveMedia(item.mediaId)
            .then((result) => {
                if (!alive) return;
                const url = result.ok ? result.data?.fileUrl : undefined;
                if (url) {
                    setSrc(url);
                    return;
                }
                // Fall back to the URL we already hold before giving up.
                setSrc(item.fileUrl || null);
                if (!item.fileUrl) setError(result.error ?? "Could not load this media");
            })
            .catch((err) => {
                if (!alive) return;
                setSrc(item.fileUrl || null);
                if (!item.fileUrl) {
                    setError(err instanceof Error ? err.message : String(err));
                }
            })
            .finally(() => {
                if (alive) setLoading(false);
            });

        return () => {
            alive = false;
        };
    }, [item.mediaId, item.fileUrl]);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return createPortal(
        <div
            role="dialog"
            aria-modal="true"
            aria-label={item.name}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
            onClick={onClose}
        >
            <button
                type="button"
                aria-label="Close media"
                className="absolute top-4 right-4 rounded-full p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                onClick={onClose}
            >
                <X className="size-6" />
            </button>

            <div
                className="flex max-h-[90dvh] w-full max-w-4xl flex-col items-center justify-center gap-3"
                onClick={(event) => event.stopPropagation()}
            >
                {loading ? (
                    <div className="flex flex-col items-center gap-3 py-16 text-white/70">
                        <Loader2 className="size-8 animate-spin" />
                        <p className="text-sm">
                            Loading {isAudio(item.mimeType) ? "audio" : isVideo(item.mimeType) ? "video" : "image"}…
                        </p>
                    </div>
                ) : error ? (
                    <div className="flex flex-col items-center gap-3 py-16 text-white/70">
                        <FileText className="size-8" />
                        <p className="text-sm">{error}</p>
                    </div>
                ) : src && isImage(item.mimeType) ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={src}
                        alt={item.name}
                        className="max-h-[82dvh] max-w-full rounded-xl object-contain shadow-2xl"
                    />
                ) : src && isVideo(item.mimeType) ? (
                    <video
                        src={src}
                        controls
                        playsInline
                        preload="metadata"
                        className="max-h-[82dvh] w-full rounded-xl bg-black shadow-2xl"
                    />
                ) : src && isAudio(item.mimeType) ? (
                    <div className="w-full max-w-md rounded-2xl bg-white/10 p-6 ring-1 ring-white/15">
                        <div className="mb-4 flex items-center gap-3 text-white">
                            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/20">
                                <Music className="size-6" />
                            </span>
                            <div className="min-w-0">
                                <p className="truncate text-sm font-medium">{item.name}</p>
                                <p className="text-xs text-white/60">{formatBytes(item.size)}</p>
                            </div>
                        </div>
                        <audio src={src} controls autoPlay className="w-full" />
                    </div>
                ) : (
                    <a
                        href={src ?? item.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        download={item.name}
                        className="flex items-center gap-2 rounded-lg bg-white/10 px-4 py-3 text-sm text-white transition-colors hover:bg-white/20"
                    >
                        <Download className="size-4" /> Download {item.name}
                    </a>
                )}

                {!loading && (
                    <p className="max-w-full truncate text-xs text-white/60">
                        {item.name}
                        {item.size ? ` · ${formatBytes(item.size)}` : ""}
                    </p>
                )}
            </div>
        </div>,
        document.body,
    );
}

function EmptyState({
    icon,
    title,
    description,
}: {
    icon: ReactNode;
    title: string;
    description: string;
}) {
    return (
        <div className="flex flex-col items-center gap-1 py-14 text-center">
            <span className="mb-2 flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground [&>svg]:size-5">
                {icon}
            </span>
            <p className="text-base font-medium">{title}</p>
            <p className="text-sm text-muted-foreground italic">{description}</p>
        </div>
    );
}

function SkeletonGrid() {
    return (
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {Array.from({ length: 9 }).map((_, index) => (
                <div
                    key={index}
                    className="aspect-square animate-pulse rounded-lg bg-muted"
                />
            ))}
        </div>
    );
}
