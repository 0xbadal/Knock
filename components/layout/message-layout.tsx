"use client"

import {
    Message,
    MessageAvatar,
    MessageContent,
} from "@/components/ui/message"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ChatInput } from "./input-layout"
import { MessageContext } from "@/components/types/interfaces"
import RoomConnection from "@/app/api/_lib/room-connections"
import { useUser } from "../../app/api/_providers/user-provider"
import { useUserContactInfo } from "@/app/api/_providers/contact-provider"
import Image from 'next/image';
import logo1 from "@/public/background1.jpg"

export function MessageLayout() {
    const { data } = useUser()
    const { userContactInfo } = useUserContactInfo()
    const { messages, sendMessage } = RoomConnection({ data, userContactInfo });
    const mine = (msg: MessageContext) => msg.from === data?.userId

    const handleVoice = () => {
        // your recording logic
    }

    const handleFiles = () => {
        // your upload logic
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
                            <MessageScrollerViewport>
                                <MessageScrollerContent>
                                    {messages.map((msg) => (
                                        <MessageScrollerItem key={msg.id} messageId={msg.id} scrollAnchor>
                                            <Message align={mine(msg) ? "end" : "start"}>
                                                <MessageAvatar>
                                                    <Avatar>
                                                        <AvatarFallback>
                                                            {mine(msg)
                                                                ? (data?.username ?? "ME").slice(0, 2).toUpperCase()
                                                                : msg.from.slice(0, 2).toUpperCase()}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                </MessageAvatar>
                                                <MessageContent>
                                                    <Bubble>
                                                        <BubbleContent>
                                                            {msg.text.length <= 0 &&
                                                                <div className="relative z-10 flex flex-1 items-center justify-center p-4">
                                                                    <h1 className="text-black text-4xl font-bold text-center">
                                                                        There is no contact, you may want to add
                                                                    </h1>
                                                                </div>
                                                            }
                                                            {msg.text}
                                                        </BubbleContent>
                                                    </Bubble>
                                                </MessageContent>
                                            </Message>
                                        </MessageScrollerItem>
                                    ))}
                                </MessageScrollerContent>
                            </MessageScrollerViewport>
                            <MessageScrollerButton />
                        </MessageScroller>
                    </MessageScrollerProvider>
                </div>

                <div className="relative z-10 shrink-0 p-2">
                    <ChatInput onSend={sendMessage} onFileSelect={handleFiles} onVoiceStart={handleVoice} />
                </div>
            </div>
        </div>
    );
}
