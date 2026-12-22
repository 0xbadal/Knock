import { useEffect, useState } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { cn } from "cn"

const LOADER_DELAY_MS = 300

const bubbles = [
    { sent: false, width: "w-[46%]" },
    { sent: true, width: "w-[32%]" },
    { sent: false, width: "w-[58%]", multiline: true },
    { sent: true, width: "w-[42%]" },
    { sent: false, width: "w-[29%]" },
    { sent: true, width: "w-[52%]", multiline: true },
    { sent: false, width: "w-[38%]" },
]

export default function MessageHistory({ loadingMore = false }: { loadingMore?: boolean }) {
    const [visible, setVisible] = useState(false)

    useEffect(() => {
        const timer = window.setTimeout(() => setVisible(true), LOADER_DELAY_MS)
        return () => window.clearTimeout(timer)
    }, [])

    if (!visible) return null

    if (loadingMore) {
        return (
            <div role="status" className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center">
                <span className="flex items-center gap-2 rounded-full bg-card/95 px-3 py-1.5 text-xs font-medium text-card-foreground shadow-sm ring-1 ring-border/70 backdrop-blur-sm">
                    <Spinner aria-hidden="true" className="size-3.5 text-primary motion-reduce:animate-none" />
                    Loading older messages…
                </span>
            </div>
        )
    }

    return (
        <div role="status" className="pointer-events-none absolute inset-0 flex flex-col justify-end gap-4 overflow-hidden p-2">
            <span className="sr-only">Loading messages…</span>
            {bubbles.map(({ sent, width, multiline }, index) => (
                <div
                    key={index}
                    aria-hidden="true"
                    className={cn("flex shrink-0 items-end gap-2", sent && "flex-row-reverse")}
                >
                    <Skeleton className="size-8 rounded-full bg-muted ring-1 ring-border/60 motion-reduce:animate-none" />
                    <div className={cn(
                        "max-w-sm space-y-2 rounded-2xl px-4 py-3.5 shadow-sm ring-1 ring-border/50",
                        sent ? "rounded-br-sm bg-primary/15 backdrop-blur-sm" : "rounded-bl-sm bg-card/95",
                        width
                    )}>
                        <Skeleton className="h-2.5 rounded-full bg-foreground/15 motion-reduce:animate-none" />
                        {multiline && <Skeleton className="h-2.5 w-2/3 rounded-full bg-foreground/15 motion-reduce:animate-none" />}
                    </div>
                </div>
            ))}
        </div>
    )
}
