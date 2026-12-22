import {
    Message,
    MessageAvatar,
    MessageContent,
} from "@/components/ui/message"
import { Bubble, BubbleContent, BubbleReactions } from "@/components/ui/bubble"
import {
    MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem,
    MessageScrollerProvider, MessageScrollerViewport
} from "@/components/ui/message-scroller"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ChatInput } from "./Input-Box/input-box"
import type { UIEvent } from "react"
import { cn } from "cn"
import { MessageAttachment } from "./messageAttachment"
import { ChatWallpaper } from "../theme/wallpaper"
import MessageHistory from "./messageHistory"
import { EmojiPicker } from "./emoji-picker"
import { MessageLayoutProps } from "./interfaces"
import { MessageCircleDashedIcon } from "lucide-react"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { MessageContext } from "@/app/api/_lib/interfaces"

// Start fetching the previous page just before the user hits the very top.
const LOAD_MORE_THRESHOLD = 80
const initials = (name: string | undefined) =>
    (name ?? "")
        .trim()
        .split(/\s+/)
        .map((part) => part.charAt(0))
        .slice(0, 2)
        .join("")
        .toUpperCase() || "?";

export function MessageLayout({ toUserId, userData, messages, sendMessage, contactInfo, reactions, setReactions, loadMore, loadingHistory, loadingMore, hasMore }: MessageLayoutProps) {

    const mine = (msg: MessageContext) => msg.from === userData?.userId
    const showInitialLoading = loadingHistory && messages.length === 0
    const handleScroll = (event: UIEvent<HTMLDivElement>) => {
        if (event.currentTarget.scrollTop > LOAD_MORE_THRESHOLD) return
        if (!hasMore || loadingHistory || loadingMore) return
        loadMore()
    }

    const setMessageReactions = (messageId: string, next: string[]) => {
        setReactions((prev) => ({ ...prev, [messageId]: next }))
    }

    return (
        <div className="flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-[22px] bg-card shadow-sm ring-1 ring-border/70">
            <div className="flex min-h-0 flex-1 flex-col">
                <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                    {/* Follows Settings → Wallpaper; "Match theme" swaps the
                        light and dark artwork with the theme. */}
                    <ChatWallpaper priority />
                    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
                        <MessageScroller>
                            <MessageScrollerViewport
                                onScroll={handleScroll}
                                preserveScrollOnPrepend
                            >
                                <MessageScrollerContent className="px-2 pb-2">
                                    {showInitialLoading
                                        ? null
                                        : messages.length === 0
                                        ? <Empty className="h-full">
                                            <EmptyHeader>
                                                <EmptyMedia variant="icon">
                                                    <MessageCircleDashedIcon />
                                                </EmptyMedia>
                                                <EmptyTitle>No messages yet</EmptyTitle>
                                                <EmptyDescription>
                                                    Send the first message to see the messages.
                                                </EmptyDescription>
                                            </EmptyHeader>
                                        </Empty>
                                        : <>
                                            {messages.map((msg) => (
                                            <MessageScrollerItem
                                                key={msg.id}
                                                messageId={msg.id}
                                                className="[content-visibility:visible]"
                                            >
                                                <Message
                                                    align={mine(msg) ? "end" : "start"}
                                                    // The reaction badge hangs below the bubble,
                                                    // so reserve room or it covers the next message.
                                                    className={cn(
                                                        "pt-2",
                                                        (reactions[msg.id]?.length ?? 0) > 0 && "pb-3"
                                                    )}
                                                >
                                                    <MessageAvatar>
                                                        <Avatar>
                                                            <AvatarFallback>
                                                                {mine(msg)
                                                                    ? initials(userData?.username)
                                                                    : initials(contactInfo?.username)}
                                                            </AvatarFallback>
                                                        </Avatar>
                                                    </MessageAvatar>
                                                    <MessageContent className={msg.file ? "[container-type:inline-size]" : undefined}>
                                                        <Bubble variant={mine(msg) ? "sent" : "received"}>
                                                            <BubbleContent className={msg.file ? "p-[6px] border-0!" : "px-1 py-2"}>
                                                                {msg.file
                                                                    ? <MessageAttachment file={msg.file} sent={mine(msg)} />
                                                                    : <span>{msg.text}</span>}
                                                            </BubbleContent>
                                                            {/* The chosen reaction lives under the
                                                                text, straddling the bubble's lower
                                                                edge. The trigger button stays put
                                                                beside the bubble. */}
                                                            {(reactions[msg.id]?.length ?? 0) > 0 && (
                                                                <BubbleReactions
                                                                    role="group"
                                                                    aria-label="Selected reaction"
                                                                    side="bottom"
                                                                    align={mine(msg) ? "end" : "start"}
                                                                    className="bg-transparent ring-0"
                                                                >
                                                                    {(reactions[msg.id] ?? []).map((reaction, index) => (
                                                                        <button
                                                                            key={`${reaction}-${index}`}
                                                                            type="button"
                                                                            aria-label={`Remove ${reaction} reaction`}
                                                                            onClick={() =>
                                                                                setMessageReactions(
                                                                                    msg.id,
                                                                                    (reactions[msg.id] ?? []).filter((_, i) => i !== index)
                                                                                )
                                                                            }
                                                                            className="rounded-lg bg-secondary px-1 py-0.5 text-sm leading-none shadow-sm ring-1 ring-border transition-colors hover:bg-muted"
                                                                        >
                                                                            {reaction}
                                                                        </button>
                                                                    ))}
                                                                </BubbleReactions>
                                                            )}
                                                            <BubbleReactions
                                                                role="group"
                                                                aria-label="Reactions"
                                                                // Sender's bubble hugs the right edge, so
                                                                // the button goes on its left; the receiver's
                                                                // bubble sits left, so the button goes right.
                                                                side={mine(msg) ? "left" : "right"}
                                                                className="bg-transparent ring-0"
                                                            >
                                                                <EmojiPicker
                                                                    mode="reaction"
                                                                    align={mine(msg) ? "end" : "start"}
                                                                    reactions={reactions[msg.id] ?? []}
                                                                    onReactionChange={(next) =>
                                                                        setMessageReactions(msg.id, next)
                                                                    }
                                                                />
                                                            </BubbleReactions>
                                                        </Bubble>
                                                    </MessageContent>
                                                </Message>
                                            </MessageScrollerItem>
                                            ))}
                                        </>}
                                </MessageScrollerContent>
                            </MessageScrollerViewport>
                            <MessageScrollerButton />
                            {showInitialLoading && <MessageHistory key={toUserId} />}
                            {loadingMore && !showInitialLoading && <MessageHistory key={toUserId} loadingMore />}
                        </MessageScroller>
                    </MessageScrollerProvider>
                </div>

                <div className="relative z-10 shrink-0">
                    <ChatInput onSend={sendMessage} />
                </div>
            </div>
        </div>
    );
}
