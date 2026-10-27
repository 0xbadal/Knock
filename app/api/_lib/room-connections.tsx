"use client"

import { MessageContext, UserInfo, ContactInfo } from '@/components/types/interfaces';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react'

type RoomConnectionProps = {
    data: UserInfo | undefined;
    contact: ContactInfo | undefined;
}

export function RoomConnection({ data, contact }: RoomConnectionProps) {
    const [messages, setMessages] = useState<MessageContext[]>([]);
    const [connection, setConnection] = useState(false);
    const wsRef = useRef<WebSocket | null>(null)
    const pendingRef = useRef<string[]>([])
    const lastSeqRef = useRef(0)
    // Server echoes every message back to us (including our own), so seq is
    // what stops duplicates from a history backfill racing a live message.
    const seenSeqsRef = useRef<Set<number>>(new Set())
    const historyRequestedRef = useRef(false)
    const router = useRouter()
    const hasRoom = data?.hasConverstaions
    const username = data?.username
    // const contact = userContactInfo?.userId

    // Frontend user clicks on Rahul's chat in the sidebar
    // const userB = contacts.find(c => c.id === selectedContactId);

    useEffect(() => {
        // Next only inlines NEXT_PUBLIC_* vars into the browser bundle.
        const url = process.env.NEXT_PUBLIC_WEBSOCKET_CONNECTION
        if (!url) {
            console.error("NEXT_PUBLIC_WEBSOCKET_CONNECTION is not defined")
            return
        }

        // /userdata is still loading. Opening now would abort the socket when
        // `data` arrives, which is what logs "closed before the connection is
        // established".
        if (!hasRoom || !username) return

        setMessages([])
        seenSeqsRef.current = new Set()
        lastSeqRef.current = 0
        pendingRef.current = []
        historyRequestedRef.current = false

        let ws: WebSocket | null = null

        // Defer by a tick so React StrictMode's dev-only mount → cleanup pass
        // cancels this effect before a socket exists, instead of opening one
        // and immediately closing it mid-handshake.
        const timer = setTimeout(() => {
            const socket = new WebSocket(url)
            ws = socket
            wsRef.current = socket

            // user clicks on a chat with specific user on sidebar
            socket.onopen = () => {
                try {
                    socket.send(JSON.stringify({ type: 'join' }))
                    
                    console.log("user has joined");
                    const queued = pendingRef.current
                    pendingRef.current = []
                    queued.forEach((text) => {
                        socket.send(JSON.stringify({ type: 'join', text, toId: userB.id }));
                    });

                    setConnection(true);
                } catch (error) {
                    console.log("Connection lost...", error);
                }
            }

            socket.onmessage = (event) => {
                const msg = JSON.parse(event.data);

                if (msg.type === 'message') {
                    if (seenSeqsRef.current.has(msg.seq)) return
                    seenSeqsRef.current.add(msg.seq)
                    lastSeqRef.current = Math.max(lastSeqRef.current, msg.seq)
                    setMessages(prev => [...prev, {
                        id: msg.id,
                        seq: msg.seq,
                        from: msg.from,
                        text: msg.text,
                        createdAt: msg.timestamp,
                    }]);
                    return
                }

                if (msg.type === 'status') {
                    // Ack of our own join, pull anything posted before we connected.
                    if (!historyRequestedRef.current) {
                        historyRequestedRef.current = true
                        socket.send(JSON.stringify({ type: 'history', lastSeq: lastSeqRef.current }))
                    }
                    return
                }

                if (msg.type === 'history') {
                    const rows: MessageContext[] = msg.messages ?? []
                    rows.forEach((m) => {
                        seenSeqsRef.current.add(m.seq)
                        lastSeqRef.current = Math.max(lastSeqRef.current, m.seq)
                    })
                    // Merge rather than replace: live messages can land while the
                    // backfill is in flight.
                    setMessages(prev => {
                        const bySeq = new Map<number, MessageContext>()
                        prev.concat(rows).forEach((m) => bySeq.set(m.seq, m))
                        return [...bySeq.values()].sort((a, b) => a.seq - b.seq)
                    })
                    return
                }

                if (msg.type === 'group-created') {
                    router.push('/chat')
                    return
                }

                if (msg.type === 'kicked') {
                    router.push('/chat')
                }
                // user-joined / user-left / invited / member-added / member-removed
                // have no presence UI yet.
            }

            // Ignore callbacks from a socket we have already replaced/closed;
            // otherwise a late close from the old room clears the new one.
            socket.onclose = () => {
                if (wsRef.current !== socket) return
                wsRef.current = null
                setConnection(false);
            }

            socket.onerror = () => {
                if (wsRef.current !== socket) return
                wsRef.current = null
            }
        }, 0)

        return () => {
            clearTimeout(timer)
            if (ws) {
                if (wsRef.current === ws) wsRef.current = null
                ws.close()
            }
        }
    }, [hasRoom, username, router]);

    const sendMessage = (text: string) => {
        if (!text) return
        console.log("this is text data", text)
        const ws = wsRef.current
        if (!ws || ws.readyState !== WebSocket.OPEN) {
            // Not connected yet, replay these once the socket opens.
            pendingRef.current.push(text)
            return
        }

        ws.send(JSON.stringify({ type: 'message', text: text }));
    }

    return ({ sendMessage, connection, messages });
}

export default RoomConnection;
