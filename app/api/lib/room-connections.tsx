import { MessageContext, UserInfo } from '@/components/types/interfaces';
import { useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react'

type RoomConnectionProps = {
    data: UserInfo | undefined;
}

export function RoomConnection({data}: RoomConnectionProps) {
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
    // Shared account fetch (one request for the whole shell), not a new one.

    useEffect(() => {
        if (!data?.username || !data.room) return

        // Next only inlines NEXT_PUBLIC_* vars into the browser bundle.
        const url = process.env.NEXT_PUBLIC_WEBSOCKET_CONNECTION
        if (!url) {
            console.error("NEXT_PUBLIC_WEBSOCKET_CONNECTION is not defined")
            return
        }

        const room = data.room
        const ws = new WebSocket(url)
        wsRef.current = ws

        ws.onopen = () => {
            try {
                ws.send(JSON.stringify({ type: 'join', room, username: data.username }))
                console.log("open", data)

                const queued = pendingRef.current
                pendingRef.current = []
                queued.forEach((text) => {
                    ws.send(JSON.stringify({ type: 'message', room, text }))
                });
                
                // if frontend and server connect safely and properly
                setConnection(true);
            } catch (error) {
                console.log("Connection lost...", error);
            }
        }

        ws.onmessage = (event) => {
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
                    timestamp: msg.timestamp,
                }]);
                console.log(messages)
                return
            }

            if (msg.type === 'status') {
                // Ack of our own join — pull anything posted before we connected.
                if (!historyRequestedRef.current) {
                    historyRequestedRef.current = true
                    ws.send(JSON.stringify({ type: 'history', room, lastSeq: lastSeqRef.current }))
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
                router.push(`/chat/${msg.roomId}`)
                return
            }

            if (msg.type === 'kicked') {
                router.push('/chat')
            }
            // user-joined / user-left / invited / member-added / member-removed
            // have no presence UI yet.
        }

        ws.onclose = () => {
            if (wsRef.current === ws) wsRef.current = null
            setConnection(false);
        }

        ws.onerror = () => {
            if (wsRef.current === ws) wsRef.current = null
        }

        return () => { ws.close() }
    }, [data]);

    const sendMessage = (text: string) => {
        console.log("value ", data?.room);
        if (!text || !data?.room) return
        
        const ws = wsRef.current
        if (!ws || ws.readyState !== WebSocket.OPEN) {
            // Not connected yet, replay these once the socket opens.
            pendingRef.current.push(text)
            return
        }
        
        // Only the text and room. Identity comes from the cookie on the handshake.
        ws.send(JSON.stringify({ type: 'message', room: data?.room, text }))

        // Nothing added to local state here: the server assigns the id + seq and
        // echoes it back over MQTT, which is what renders the message.
    }

  return ({ sendMessage, connection, messages });
}

export default RoomConnection;