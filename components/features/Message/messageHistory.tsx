import { MessageHistoryProps } from "@/components/types/props";

// Overlay shown while an older page is in flight. It lives outside the scroll
// content on purpose: adding/removing a row at the top would move the messages
// the user is reading, so this floats above the viewport instead.
export default function MessageHistory({ loading }: MessageHistoryProps) {
    if (!loading) return null

    return (
        <div
            role="status"
            aria-label="Loading older messages"
            className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center"
        >
            <div className="flex items-center gap-2 rounded-full bg-background/90 px-3 py-1.5 text-xs text-muted-foreground shadow-sm ring-1 ring-border">
                <span className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Loading older messages…
            </div>
        </div>
    )
}
