"use client"

import { MessageContext } from '@/components/types/interfaces';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react'

type RoomConnectionProps = { toUserId: string | null }
type MessageProps = {
    text: string;
    files: File;
    form: FormData;
}

// Must match the page size the API returns for `type: 'history'`.
const PAGE_SIZE = 50

export function RoomConnection({ toUserId }: RoomConnectionProps) {
    const [messages, setMessages] = useState<MessageContext[]>([]);
    const [connection, setConnection] = useState(false);
    const [loadingMore, setLoadingMore] = useState(false);
    const [hasMore, setHasMore] = useState(false);
    const wsRef = useRef<WebSocket | null>(null)
    // store the user message temporary
    const pendingRef = useRef<MessageProps[]>([])
    const lastSeqRef = useRef(0)
    // Server echoes every message back to us (including our own), so seq is
    // what stops duplicates from a history backfill racing a live message.
    const seenSeqsRef = useRef<Set<number>>(new Set())
    const historyRequestedRef = useRef(false)
    // Oldest seq currently in the list; the cursor for the next older page.
    const oldestSeqRef = useRef<number | null>(null)
    const hasMoreRef = useRef(false)
    const historyLoadingRef = useRef(false)
    // Cursor of the in-flight backwards request (null = initial/forward load).
    const pendingBeforeSeqRef = useRef<number | null>(null)
    const router = useRouter()

    useEffect(() => {
        // Next only inlines NEXT_PUBLIC_* vars into the browser bundle.
        const url = process.env.NEXT_PUBLIC_WEBSOCKET_CONNECTION
        if (!url) {
            console.error("NEXT_PUBLIC_WEBSOCKET_CONNECTION is not defined")
            return
        }

        if (!toUserId) return

        setMessages([])
        seenSeqsRef.current = new Set()
        lastSeqRef.current = 0
        pendingRef.current = []
        historyRequestedRef.current = false
        oldestSeqRef.current = null
        hasMoreRef.current = false
        historyLoadingRef.current = false
        pendingBeforeSeqRef.current = null
        setHasMore(false)
        setLoadingMore(false)
        setConnection(false);

        let ws: WebSocket | null = null

        // Defer by a tick so React StrictMode's dev-only mount → cleanup pass
        // cancels this effect before a socket exists, instead of opening one
        // and immediately closing it mid-handshake.
        const timer = setTimeout(() => {
            const socket = new WebSocket(url)
            ws = socket
            wsRef.current = socket

            // user clicks on a chat with specific user on messageSidebar
            socket.onopen = () => {
                try {
                    socket.send(JSON.stringify({ type: 'join', toUserId }))
                    pendingRef.current.forEach((text, file, form) => {
                        socket.send(JSON.stringify({ type: 'join', text, file, form, toId: toUserId }));
                    });
                    console.log("file", pendingRef.current)
                    pendingRef.current = []
                    setConnection(true);
                } catch (error) {
                    console.log("Connection lost...", error);
                }
            }

            socket.onmessage = (event) => {
                const msg = JSON.parse(event.data);
                console.log("message received: ", msg)
                if (msg.type === 'message') {
                    if (seenSeqsRef.current.has(msg.seq)) return
                    seenSeqsRef.current.add(msg.seq)
                    lastSeqRef.current = Math.max(lastSeqRef.current, msg.seq)
                    setMessages(prev => [...prev, {
                        id: msg.id,
                        seq: msg.seq,
                        from: msg.from,
                        text: msg.text,
                        file: msg.file,
                        record: msg.record,
                        createdAt: msg.timestamp,
                    }]);
                    return
                }

                if (msg.type === 'status') {
                    // Ack of our own join. Open on the newest page; older pages
                    // come from `loadMore` as the user scrolls up.
                    if (!historyRequestedRef.current) {
                        historyRequestedRef.current = true
                        historyLoadingRef.current = true
                        socket.send(JSON.stringify({ type: 'history' }))
                    }
                    return
                }

                if (msg.type === 'history') {
                    const rows: MessageContext[] = msg.messages ?? []
                    const requestedBefore = pendingBeforeSeqRef.current

                    historyLoadingRef.current = false
                    pendingBeforeSeqRef.current = null
                    setLoadingMore(false)

                    let added = 0
                    rows.forEach((m) => {
                        if (!seenSeqsRef.current.has(m.seq)) added += 1
                        seenSeqsRef.current.add(m.seq)
                        lastSeqRef.current = Math.max(lastSeqRef.current, m.seq)
                    })

                    if (rows.length > 0) {
                        // Rows arrive ascending, so [0] is the oldest in the page.
                        const oldest = rows[0].seq
                        oldestSeqRef.current =
                            oldestSeqRef.current === null
                                ? oldest
                                : Math.min(oldestSeqRef.current, oldest)
                    }

                    let more =
                        typeof msg.hasMore === 'boolean'
                            ? msg.hasMore
                            : rows.length >= PAGE_SIZE

                    // A backwards page that adds nothing means the cursor is
                    // exhausted (also stops an infinite loop against a server
                    // that ignores `beforeSeq`).
                    if (requestedBefore !== null && added === 0) more = false

                    hasMoreRef.current = more
                    setHasMore(more)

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
                setConnection(false);
            }
        }, 0)

        return () => {
            clearTimeout(timer)
            if (ws) {
                if (wsRef.current === ws) wsRef.current = null
                ws.close()
            }
        }
    }, [toUserId]);

    const sendMessage = (text: string, files: File, record: FormData) => {
        if (!text && !files && !record) return
        const ws = wsRef.current
        const data = {
            text: text,
            files: files,
            form: record,
        }
        if (!ws || ws.readyState !== WebSocket.OPEN) {
            // Not connected yet, replay these once the socket opens.
            pendingRef.current.push(data)
            return
        }
        
        ws.send(JSON.stringify({ type: 'message', payload: data }));
    }

    // Fetch the page of messages immediately older than what we already have.
    // Called from the scroll container when the user reaches the top; the
    // guards live in refs so repeated scroll events can't stack requests.
    const loadMore = () => {
        const ws = wsRef.current
        if (!ws || ws.readyState !== WebSocket.OPEN) return
        if (!hasMoreRef.current || historyLoadingRef.current) return

        const beforeSeq = oldestSeqRef.current
        if (!beforeSeq) return

        historyLoadingRef.current = true
        pendingBeforeSeqRef.current = beforeSeq
        setLoadingMore(true)
        ws.send(JSON.stringify({ type: 'history', beforeSeq }))
    }

    return ({ sendMessage, connection, messages, loadMore, loadingMore, hasMore });
}

export default RoomConnection;
