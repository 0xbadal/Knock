"use client"

import {
    Message,
    MessageAvatar,
    MessageContent,
    MessageFooter,
} from "@/components/ui/message"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useEffect, useRef, useState } from "react"
import { useUserData } from "../../app/apis/handlers"
import { ChatInput } from "./input-layout"
import { UserInfo, MessageContext } from "@/components/types/interfaces"

export function MessageDemo() {
    const [messages, setMessages] = useState<MessageContext[]>([]);
    const [statuses, setStatuses] = useState<Record<string, string>>({})
    const [data, setData] = useState<UserInfo | null>(null)
    const wsRef = useRef<WebSocket | null>(null)
    const connectedRef = useRef(false)
    const pendingRef = useRef<string[]>([])

    const { handleUserData } = useUserData()

    useEffect(() => {
        handleUserData().then((data) => {
            if (data) setData(data)
        }).catch(console.error)
    }, []);

    const sendMessage = (text: string) => {
        if (!text || !data?.username || !data.room) return
        if (wsRef.current?.readyState !== WebSocket.OPEN) {
            pendingRef.current.push(text)
            return
        }
        wsRef.current.send(JSON.stringify({ type: 'message', to: data.username, room: data.room, text }))
        setMessages((prev) => [
            ...prev,
            {
                id: crypto.randomUUID(),
                from: { username: data.username, date: new Date(), status: true },
                to: { username: data.username, date: new Date(), status: true },
                message: text,
            },
        ])
    }

    const connect = () => {
        if (wsRef.current) return
        const ws = new WebSocket('ws://localhost:3000')
        wsRef.current = ws

        ws.onopen = () => {
            connectedRef.current = true
            if (data?.username && data?.room) {
                ws.send(JSON.stringify({ type: 'join', username: data.username, room: data.room }))
            }
            const queued = pendingRef.current
            pendingRef.current = []
            queued.forEach((text) => sendMessage(text))
        }

        ws.onmessage = (event) => {
            const msg = JSON.parse(event.data)
            if (msg.type === 'status') {
                setStatuses(prev => ({ ...prev, [msg.user]: msg.status }))
            }
            if (msg.type === 'message') {
                const from = typeof msg.from === 'string' ? msg.from : msg.from?.username
                if (!from) return
                // The broker echoes our own message back — it is already in the list.
                if (from === data?.username) return

                setMessages(prev => [...prev, {
                    id: typeof msg.id === 'string' ? msg.id : crypto.randomUUID(),
                    from: { username: from, date: new Date(), status: true },
                    to: { username: data?.username ?? '', date: new Date(), status: true },
                    message: msg.message,
                }])
            }
        }

        ws.onclose = () => {
            connectedRef.current = false
            wsRef.current = null
        }

        ws.onerror = () => {
            connectedRef.current = false
            wsRef.current = null
        }
    }

    useEffect(() => {
        if (!data?.username || !data.room) return
        connect()
        if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'join', username: data.username, room: data.room }))
        }
    }, [data])

    const handleVoice = () => {
        // your recording logic
    };

    const handleFiles = (files: File[]) => {
        // your upload logic
    };

    return (
        <>
            <p>{messages.map((value) => (value.message))}</p>
            {/* Show chat filed */}
            <MessageScrollerProvider autoScroll defaultScrollPosition="end">
                <MessageScroller>
                    <MessageScrollerViewport>
                        <MessageScrollerContent>
                            {messages.map((msg) => (
                                <MessageScrollerItem key={msg.id} messageId={msg.id} scrollAnchor>
                                    <Message align={data?.username === "user" ? "end" : "start"}>
                                        <MessageAvatar>
                                            <Avatar>
                                                <AvatarFallback>{data?.username === "user" ? "ME" : "YOU"}</AvatarFallback>
                                            </Avatar>
                                        </MessageAvatar>
                                        <MessageContent>
                                            <Bubble>
                                                <BubbleContent>
                                                    {msg.message}
                                                </BubbleContent>
                                            </Bubble>
                                        </MessageContent>
                                        <MessageFooter>
                                            {/* {statuses} */}
                                        </MessageFooter>
                                    </Message>
                                </MessageScrollerItem>
                            ))}
                        </MessageScrollerContent>
                    </MessageScrollerViewport>
                    <MessageScrollerButton />
                </MessageScroller>
            </MessageScrollerProvider>

            {/* Input chat list */}
            <div className="flex flex-col h-screen">
                <div className="flex min-h-0 w-full max-w-sm flex-1 flex-col gap-6 p-4">
                    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto">
                        {messages.map((msg, i) => (
                            <Message key={i} align={msg.from.username === data?.username ? "end" : "start"}>
                                <MessageAvatar>
                                    <Avatar>
                                        <AvatarFallback>{msg.from.username?.[0]?.toUpperCase()}</AvatarFallback>
                                    </Avatar>
                                </MessageAvatar>
                                <MessageContent>
                                    <Bubble>
                                        <BubbleContent>{msg.message}</BubbleContent>
                                    </Bubble>
                                </MessageContent>
                            </Message>
                        ))}
                    </div>
                </div>
                    <ChatInput onSend={sendMessage} onFileSelect={handleFiles} onVoiceStart={handleVoice} />
            </div>
        </>
    );
}
