import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "cn"

type MessageHistoryProps = {
    /** First page of the open conversation is loading. */
    loadingHistory?: boolean
    /** The next older page is loading after the user reached the top. */
    loadingMore?: boolean
}

const SKELETON_WIDTHS = [58, 40, 52, 34]

/**
 * Visible loading state for HTTP-backed history. Rendering skeleton bubbles
 * inside the scroll content (instead of an unobtrusive overlay) makes it clear
 * that older messages are on their way.
 */
export default function MessageHistory({
    loadingHistory = false,
    loadingMore = false,
}: MessageHistoryProps) {
    const loading = loadingHistory || loadingMore
    if (!loading) return null

    const initialLoad = loadingHistory && !loadingMore
    const rows = initialLoad ? SKELETON_WIDTHS : SKELETON_WIDTHS.slice(0, 2)
    const label = loadingMore ? "Loading older messages…" : "Loading messages…"

    return (
        <>
            <div
                role="status"
                aria-live="polite"
                aria-label={label}
                className="flex shrink-0 justify-center py-2"
            >
                <div className="flex items-center gap-2 rounded-full bg-background/90 px-3 py-1.5 text-xs text-muted-foreground shadow-sm ring-1 ring-border">
                    <Spinner className="size-3.5" />
                    <span>{label}</span>
                </div>
            </div>
            <div
                aria-hidden="true"
                className="flex shrink-0 flex-col gap-3 px-1 pb-2"
            >
                {rows.map((width, index) => {
                    const alignEnd = !initialLoad && index % 2 === 1
                    return (
                        <div
                            key={`${label}-${index}`}
                            className={cn(
                                "flex w-full items-end gap-2",
                                alignEnd && "flex-row-reverse",
                            )}
                        >
                            <Skeleton className="size-8 shrink-0 rounded-full" />
                            <Skeleton
                                className="h-10 rounded-2xl"
                                style={{ width: `${width}%` }}
                            />
                        </div>
                    )
                })}
            </div>
        </>
    )
}
