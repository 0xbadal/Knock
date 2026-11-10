import {
    Message,
    MessageAvatar,
    MessageContent,
} from "@/components/ui/message"
import { Bubble, BubbleContent, BubbleReactions } from "@/components/ui/bubble"
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, 
   MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ChatInput } from "./Input-Box/input-box"
import { MessageContext } from "@/components/types/interfaces"
import Image from 'next/image';
import logo1 from "@/public/background1.jpg"
import MessageHistory from "./messageHistory"
import { MessageLayoutProps } from "@/components/types/props"
import { EmojiPicker } from "./emoji-picker"
import type { UIEvent } from "react"
import { Handlee } from "next/font/google"

// Start fetching the previous page just before the user hits the very top.
const LOAD_MORE_THRESHOLD = 80

export function MessageLayout({ userData, messages, sendMessage, toUserId, reactions, setReactions, loadMore, loadingMore }: MessageLayoutProps) {

    const mine = (msg: MessageContext) => msg.from === userData?.userId

    const handleScroll = (event: UIEvent<HTMLDivElement>) => {
        if (event.currentTarget.scrollTop > LOAD_MORE_THRESHOLD) return
        // `loadMore` is itself guarded (no socket, no more pages, in flight).
        loadMore()
    }

    const setMessageReactions = (messageId: string, next: string[]) => {
        setReactions((prev) => ({ ...prev, [messageId]: next }))
    }

    return (
        <div className="flex min-h-0 w-full flex-1 flex-col">
            <div className="flex min-h-0 flex-1 flex-col">
                <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
                    <Image
                        src={logo1}
                        alt="chat_background"
                        fill
                        className="object-cover z-0"
                        sizes="(max-width: 768px) 100vw, 50vw"
                        style={{ objectFit: 'cover' }}
                        priority
                    />
                    <MessageScrollerProvider autoScroll defaultScrollPosition="end">
                        <MessageScroller>
                            <MessageScrollerViewport onScroll={handleScroll}>
                                <MessageScrollerContent className="gap-8 px-3 pb-8">
                                    {messages.map((msg) => (
                                        <MessageScrollerItem key={msg.id} messageId={msg.id} scrollAnchor className="[content-visibility:visible]">
                                            <Message align={mine(msg) ? "end" : "start"}>
                                                <MessageAvatar>
                                                    <Avatar>
                                                        <AvatarFallback>
                                                            {mine(msg)
                                                                ? userData?.username.split(' ')
                                                                    .map(word => word.charAt(0).toUpperCase())
                                                                    .join('')
                                                                : msg.from.split(' ')
                                                                    .map(word => word.charAt(0).toUpperCase())
                                                                    .join('')}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                </MessageAvatar>
                                                <MessageContent>
                                                    <Bubble variant={mine(msg) ? "default" : "tinted"}>
                                                        <BubbleContent>
                                                            {/* current messages */}
                                                            <span>{msg.text}</span>
                                                        </BubbleContent>
                                                        <BubbleReactions
                                                            role="group"
                                                            aria-label="Reactions"
                                                            side="bottom"
                                                            align={mine(msg) ? "end" : "start"}
                                                            className="top-full bottom-auto translate-y-0 bg-transparent ring-0"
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
                                    {/* <Marker role="status">
                                                <MarkerContent className="shimmer">
                                                    <span className="font-medium">Oliver</span> is typing...
                                                </MarkerContent>
                                            </Marker> */}
                                </MessageScrollerContent>
                            </MessageScrollerViewport>
                            <MessageHistory loading={loadingMore} />
                            <MessageScrollerButton />
                        </MessageScroller>
                    </MessageScrollerProvider>
                </div>

                <div className="relative z-10 shrink-0">
                    <ChatInput
                        onSend={sendMessage}
                    />
                </div>
            </div>
        </div>
    );
}
