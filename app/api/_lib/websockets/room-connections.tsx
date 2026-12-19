"use client"

import type { SendMessage } from '@/components/features/Message/interfaces'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { retriveMedia, uploadMediaFile } from '../nodejs/upload-file'
import type { MessageContext, MessageProps, RoomConnectionProps, UserRealtimeEvent } from '../interfaces'
import { ActivityDetector } from './activity-detaction'

// Must match the page size the API returns for `type: 'history'`.
const PAGE_SIZE = 50

// Reconnect backoff: 1s, 2s, 4s, ... capped at 15s, giving up after ~10 tries.
const RECONNECT_BASE_MS = 1_000
const RECONNECT_MAX_MS = 15_000
const RECONNECT_MAX_ATTEMPTS = 10

/** The server sends `timestamp` as epoch millis; MessageContext wants an ISO string. */
function toIso(timestamp: unknown): string {
    return typeof timestamp === 'number' && Number.isFinite(timestamp)
        ? new Date(timestamp).toISOString()
        : new Date().toISOString()
}

/** One frame as produced by the server (api/webSockets). */
type ServerFrame = {
    type: string
    id?: string
    from?: string
    text?: string
    seq?: number
    timestamp?: number
    success?: boolean
    message?: string
    hasMore?: boolean
    roomId?: string
    toUserId?: string
    peerId?: string | null
    files?: Array<{
        mediaId: string
        mimeType: string
        size: number
        fileName: string
        fileUrl: string
        thumbUrl: string
    }>
    messages?: Array<{
        id: string
        seq: number
        from: string
        text: string
        timestamp: number
    }>
}

export function RoomConnection({ toUserId, onUserEvent }: RoomConnectionProps) {
    const [messages, setMessages] = useState<MessageContext[]>([])
    const [connection, setConnection] = useState(false)
    const [loadingMore, setLoadingMore] = useState(false)
    const [hasMore, setHasMore] = useState(false)
    const wsRef = useRef<WebSocket | null>(null)
    // store the user message temporary
    const pendingRef = useRef<MessageProps[]>([])
    const lastSeqRef = useRef(0)
    // Server echoes every message back to us (including our own), so the id is
    // what stops duplicates from a history backfill racing a live message.
    // Ids (not seqs) are the key because a multi-file upload shares one seq.
    const seenIdsRef = useRef<Set<string>>(new Set())
    const historyRequestedRef = useRef(false)
    // Oldest seq currently in the list; the cursor for the next older page.
    const oldestSeqRef = useRef<number | null>(null)
    const hasMoreRef = useRef(false)
    const historyLoadingRef = useRef(false)
    // Cursor of the in-flight backwards request (null = initial/forward load).
    const pendingBeforeSeqRef = useRef<number | null>(null)
    // Latest target/event callback for callbacks that outlive a single render.
    const toUserIdRef = useRef<string | null>(toUserId)
    const onUserEventRef = useRef(onUserEvent)
    onUserEventRef.current = onUserEvent
    // True after a join request until its matching `status` ack arrives.
    // Frames from the previous room are ignored in that window.
    const joinPendingRef = useRef(false)
    if (toUserIdRef.current !== toUserId) {
        toUserIdRef.current = toUserId
        joinPendingRef.current = toUserId !== null
    }
    const router = useRouter()

    // The socket stays alive for the lifetime of the chat page (even with no
    // conversation selected) so user-scoped events still arrive. Switching
    // contacts only changes the joined room on the existing connection.
    useEffect(() => {
        // Next only inlines NEXT_PUBLIC_* vars into the browser bundle.
        const url = process.env.NEXT_PUBLIC_WEBSOCKET_CONNECTION
        if (!url) {
            console.error("NEXT_PUBLIC_WEBSOCKET_CONNECTION is not defined")
            return
        }

        let disposed = false
        let reconnectAttempts = 0
        let reconnectTimer: ReturnType<typeof setTimeout> | null = null
        let detector: ActivityDetector | null = null

        // Send only if the socket is open; returns whether it went out.
        const send = (payload: unknown): boolean => {
            const socket = wsRef.current
            if (!socket || socket.readyState !== WebSocket.OPEN) return false
            socket.send(JSON.stringify(payload))
            return true
        }

        const requestHistory = (payload: Record<string, unknown>) => {
            if (!send({ type: 'history', ...payload })) return
            historyLoadingRef.current = true
        }

        const scheduleReconnect = () => {
            if (disposed || reconnectAttempts >= RECONNECT_MAX_ATTEMPTS) return
            const delay = Math.min(RECONNECT_BASE_MS * 2 ** reconnectAttempts, RECONNECT_MAX_MS)
            reconnectAttempts += 1
            console.warn(`Chat socket closed, reconnecting in ${delay}ms (attempt ${reconnectAttempts})`)
            reconnectTimer = setTimeout(() => {
                reconnectTimer = null
                connect()
            }, delay)
        }

        const connect = () => {
            if (disposed) return

            const socket = new WebSocket(url)
            wsRef.current = socket

            // Sending message from client to server
            socket.onopen = () => {
                if (disposed || wsRef.current !== socket) return

                reconnectAttempts = 0
                setConnection(true)

                const active = toUserIdRef.current
                if (active) {
                    joinPendingRef.current = true
                    socket.send(JSON.stringify({ type: 'join', toUserId: active }))
                } else {
                    joinPendingRef.current = false
                }

                // Replay anything the user sent while we were offline, for the
                // conversation that is still open.
                const queued = pendingRef.current
                pendingRef.current = []
                for (const data of queued) {
                    if (!active || data.userId !== active) continue
                    if (data.text) {
                        socket.send(JSON.stringify({ type: 'message', text: data.text, toUserId: active }))
                    }
                    if (data.files?.length) {
                        void uploadMediaFile(Array.from(data.files), data.text ?? '', active)
                    }
                }
            }

            socket.onmessage = (event) => {
                if (wsRef.current !== socket) return

                let msg: ServerFrame
                try {
                    msg = JSON.parse(event.data) as ServerFrame
                } catch {
                    console.error('Chat socket received a non-JSON frame')
                    return
                }

                // User-scoped events refresh the contact list and sidebar even
                // when no conversation is selected or another room is open.
                if (msg.type === 'inbox_updated') {
                    const userEvent: UserRealtimeEvent = {
                        type: 'inbox_updated',
                        roomId: msg.roomId,
                        peerId: msg.peerId,
                        from: msg.from,
                        seq: msg.seq,
                        timestamp: msg.timestamp,
                    }
                    onUserEventRef.current?.(userEvent)
                    return
                }

                if (msg.type === 'contacts_changed') {
                    onUserEventRef.current?.({
                        type: 'contacts_changed',
                        roomId: msg.roomId,
                        peerId: msg.peerId,
                    })
                    return
                }

                if (msg.type === 'message') {
                    // Ignore frames left over from the previous room while the
                    // new join is still being processed.
                    if (!toUserIdRef.current || joinPendingRef.current) return
                    const { id, from, text } = msg
                    const seq = Number(msg.seq) || 0
                    if (typeof id !== 'string' || typeof from !== 'string' || typeof text !== 'string') return
                    if (seenIdsRef.current.has(id)) return
                    seenIdsRef.current.add(id)
                    lastSeqRef.current = Math.max(lastSeqRef.current, seq)
                    setMessages(prev => [...prev, {
                        id,
                        seq,
                        from,
                        text,
                        createdAt: toIso(msg.timestamp),
                    }])
                    // The conversation is open, so this message is already seen.
                    send({ type: 'mark_read', toUserId: toUserIdRef.current, seq })
                    return
                }

                if (msg.type === 'status') {
                    // Ack of our own join. Each join is answered with one status
                    // frame; leaving it pending avoids accepting a stale ack
                    // from a conversation the user already switched away from.
                    if (
                        joinPendingRef.current &&
                        toUserIdRef.current &&
                        msg.toUserId === toUserIdRef.current
                    ) {
                        joinPendingRef.current = false
                        const active = toUserIdRef.current

                        send({ type: 'mark_read', toUserId: active })

                        // First connection: open on the newest page. Reconnect:
                        // fill the gap since the newest message we already have.
                        if (historyRequestedRef.current && lastSeqRef.current > 0) {
                            requestHistory({ lastSeq: lastSeqRef.current })
                        } else {
                            historyRequestedRef.current = true
                            requestHistory({})
                        }
                    }
                    setConnection(true)
                    return
                }

                if (msg.type === 'media_uploaded') {
                    if (!toUserIdRef.current || joinPendingRef.current) return
                    if (msg.success !== true || !Array.isArray(msg.files)) return
                    if (typeof msg.from !== 'string') return

                    const seq = Number(msg.seq) || 0
                    const from = msg.from

                    // One bubble per file: a single upload can carry several.
                    const next: MessageContext[] = []
                    for (const file of msg.files) {
                        if (!file?.mediaId || seenIdsRef.current.has(file.mediaId)) continue
                        seenIdsRef.current.add(file.mediaId)
                        next.push({
                            id: file.mediaId,
                            seq,
                            from,
                            file: {
                                mediaId: file.mediaId,
                                mimeType: file.mimeType,
                                size: file.size,
                                fileName: file.fileName,
                                fileUrl: file.fileUrl,
                                thumbUrl: file.thumbUrl,
                            },
                            createdAt: toIso(msg.timestamp),
                        })
                    }

                    if (next.length === 0) return
                    lastSeqRef.current = Math.max(lastSeqRef.current, seq)
                    setMessages(prev => [...prev, ...next])
                    send({ type: 'mark_read', toUserId: toUserIdRef.current, seq })
                    return
                }

                if (msg.type === 'history') {
                    // A response for the previous contact can still be in flight
                    // when the user switches conversations on the same socket.
                    if (!toUserIdRef.current || joinPendingRef.current) return
                    const rows: MessageContext[] = (msg.messages ?? []).map((m) => ({
                        id: m.id,
                        seq: m.seq,
                        from: m.from,
                        text: m.text,
                        createdAt: toIso(m.timestamp),
                    }))
                    const requestedBefore = pendingBeforeSeqRef.current

                    historyLoadingRef.current = false
                    pendingBeforeSeqRef.current = null
                    setLoadingMore(false)

                    let added = 0
                    for (const m of rows) {
                        if (!seenIdsRef.current.has(m.id)) added += 1
                        seenIdsRef.current.add(m.id)
                        lastSeqRef.current = Math.max(lastSeqRef.current, m.seq)
                    }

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
                    // backfill is in flight. Keyed by id so a multi-file upload
                    // (one seq, several ids) is not collapsed.
                    setMessages(prev => {
                        const byId = new Map<string, MessageContext>()
                        for (const m of prev) byId.set(m.id, m)
                        for (const m of rows) byId.set(m.id, m)
                        return [...byId.values()].sort((a, b) => a.seq - b.seq || a.id.localeCompare(b.id))
                    })
                    return
                }

                if (msg.type === 'group-created' || msg.type === 'kicked') {
                    router.push('/chat')
                    return
                }

                if (msg.type === 'error') {
                    // Server-side rejection (bad room, bad payload, ...). Without
                    // this the UI just sat there looking connected.
                    console.error('Chat socket error:', msg.message)
                }
                // user-joined / user-left / invited / member-added / member-removed
                // have no presence UI yet.
            }

            // Ignore callbacks from a socket we have already replaced/closed;
            // otherwise a late close from the old room clears the new one.
            socket.onclose = () => {
                if (wsRef.current !== socket) return
                wsRef.current = null
                setConnection(false)
                // A dead socket must not block pagination forever.
                historyLoadingRef.current = false
                pendingBeforeSeqRef.current = null
                setLoadingMore(false)
                scheduleReconnect()
            }

            socket.onerror = () => {
                // The browser fires `close` right after, which drives reconnect.
                console.error('Chat socket error event')
            }
        }

        // Presence on the same socket: the server registers presence when the
        // connection is authenticated, and accepts set_status here. The separate
        // PresenceClient opened a second socket (and needed a token the browser
        // cannot read), so it is not used.
        detector = new ActivityDetector(
            {
                setStatus: (status) => {
                    send({ type: 'set_status', status })
                },
            },
            { idleTimeout: 300_000, awayTimeout: 600_000 },
        )

        // Defer by a tick so React StrictMode's dev-only mount → cleanup pass
        // cancels this effect before a socket exists, instead of opening one
        // and immediately closing it mid-handshake.
        const timer = setTimeout(connect, 0)

        return () => {
            disposed = true
            clearTimeout(timer)
            if (reconnectTimer) clearTimeout(reconnectTimer)
            detector?.destroy()

            const socket = wsRef.current
            wsRef.current = null
            if (socket) {
                // Detach first so the intentional close cannot schedule a retry.
                socket.onopen = null
                socket.onmessage = null
                socket.onclose = null
                socket.onerror = null
                socket.close()
            }
        }
    }, [router])

    // Switching conversations resets the local timeline and moves the socket
    // to the selected room (or out of the room entirely when none is open).
    useEffect(() => {
        setMessages([])
        seenIdsRef.current = new Set()
        lastSeqRef.current = 0
        pendingRef.current = []
        historyRequestedRef.current = false
        oldestSeqRef.current = null
        hasMoreRef.current = false
        historyLoadingRef.current = false
        pendingBeforeSeqRef.current = null
        setHasMore(false)
        setLoadingMore(false)

        const active = toUserId
        const socket = wsRef.current
        const open = socket && socket.readyState === WebSocket.OPEN

        if (!active) {
            joinPendingRef.current = false
            if (open) socket.send(JSON.stringify({ type: 'leave' }))
            return
        }

        joinPendingRef.current = true
        if (open) socket.send(JSON.stringify({ type: 'join', toUserId: active }))
    }, [toUserId])

    const sendMessage: SendMessage = async (text, files, record) => {
        if (!text && !record && !files?.length) return;
        if (!toUserId) throw new Error('toUserId is not set');
        const ws = wsRef.current

        if (!ws || ws.readyState !== WebSocket.OPEN) {
            // Not connected yet; replay these once the socket opens.
            pendingRef.current.push({ text, files, form: record, userId: toUserId })
            return
        }

        if (text) {
            // Sending normal text (UTF-8) messages in JSON format
            ws.send(JSON.stringify({ type: 'message', text, toUserId }));
        }

        if (files && files.length > 0) {
            // Sending file such as images, videos, docs etc.
            const THRESHOLD = 100 * 1024 * 1024;
            const file = files[0];
            // The sender's own bubble arrives from the server's media_uploaded
            // broadcast, so nothing is rendered optimistically here.
            if (file.size < THRESHOLD) {
                const result = await uploadMediaFile(files, text ?? "", toUserId);
                if (!result.ok) console.error('File upload failed:', result.error);
            } else {
                // implement later
                // sending large file directly to S3 cloud service
            }
        }
    }

    // bring the file urls when user click on the file
    const showMediaFiles = (mediaId: string) => {
        if (!toUserId) throw new Error('toUserId is not set');
        return retriveMedia(mediaId);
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

    // Drop the local list and re-open on the newest page. Used after "clear
    // chat" / "delete chat", where the server's per-user clear cursor hides
    // everything up to the action and the next history page may be empty.
    const refreshMessages = () => {
        setMessages([])
        seenIdsRef.current = new Set()
        lastSeqRef.current = 0
        oldestSeqRef.current = null
        hasMoreRef.current = false
        historyLoadingRef.current = false
        pendingBeforeSeqRef.current = null
        setHasMore(false)
        setLoadingMore(false)

        const ws = wsRef.current
        if (toUserIdRef.current && ws && ws.readyState === WebSocket.OPEN) {
            historyLoadingRef.current = true
            ws.send(JSON.stringify({ type: 'history' }))
        }
    }

    return ({ sendMessage, showMediaFiles, loadMore, refreshMessages, messages, connection, loadingMore, hasMore });
}

export default RoomConnection;
