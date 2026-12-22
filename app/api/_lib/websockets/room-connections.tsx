"use client"

import type { SendMessage } from '@/components/features/Message/interfaces'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useUser } from '@/app/api/_providers/user-provider'
import { retriveMedia, uploadMediaFile } from '../nodejs/upload-file'
import type { MessageContext, UploadedFileProps, MessageProps, RoomConnectionProps, UserRealtimeEvent } from '../interfaces'
import { ActivityDetector } from './activity-detaction'
import {
    addLocalMessage,
    clearLocalMessages,
    createLocalMessageId,
    mergeMessagesByTimestamp,
    readLocalMessages,
    removeLocalMessages,
} from './local-messages'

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

/**
 * Voice recordings arrive as a `FormData` with an `audio` blob while attached
 * files arrive as `File[]`. The upload endpoint expects files, so normalize
 * both into one list.
 */
function uploadFilesFrom(
    files?: FileList | File[],
    form?: FormData,
): File[] {
    const list: File[] = files ? Array.from(files) : []
    const recorded = form?.get('audio')
    if (recorded instanceof File) {
        list.push(recorded)
    }
    return list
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
    roomId?: string
    toUserId?: string
    peerId?: string | null
    uploadId?: string
    files?: UploadedFileProps[]
}

export function RoomConnection({ toUserId, onUserEvent }: RoomConnectionProps) {
    const { data: userData } = useUser()
    const viewerId = userData?.userId ?? null
    const [messages, setMessages] = useState<MessageContext[]>([])
    const [connection, setConnection] = useState(false)
    const wsRef = useRef<WebSocket | null>(null)
    // store the user message temporary
    const pendingRef = useRef<MessageProps[]>([])
    // Server echoes every message back to us (including our own), so the id is
    // what stops duplicates from a history backfill racing a live message.
    // Ids (not seqs) are the key because a multi-file upload shares one seq.
    const seenIdsRef = useRef<Set<string>>(new Set())
    // Latest target/event callback for callbacks that outlive a single render.
    const toUserIdRef = useRef<string | null>(toUserId)
    const viewerIdRef = useRef<string | null>(viewerId)
    viewerIdRef.current = viewerId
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
                        socket.send(JSON.stringify({
                            type: 'message',
                            text: data.text,
                            toUserId: active,
                            ...(data.id ? { id: data.id } : {}),
                            ...(data.timestamp ? { timestamp: data.timestamp } : {}),
                        }))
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
                    // Synthetic echo for a blocked send: keep the optimistic
                    // local-only copy, never advance the room cursor / mark
                    // read, and never treat it as a delivered server row.
                    if (seq <= 0) return
                    if (seenIdsRef.current.has(id)) return
                    seenIdsRef.current.add(id)
                    // The server persisted this message (normal send or a
                    // retried local one): its local-only copy is no longer needed.
                    removeLocalMessages(
                        viewerIdRef.current,
                        toUserIdRef.current,
                        [id],
                    )
                    setMessages(prev => mergeMessagesByTimestamp(prev, [{
                        id,
                        seq,
                        from,
                        text,
                        createdAt: toIso(msg.timestamp),
                    }]))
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
                        send({ type: 'mark_read', toUserId: toUserIdRef.current })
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
                                caption: file.caption, width: file.width, height: file.height,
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
                    // Replace only our own pending upload, even for identical filenames.
                    const pendingId = from === viewerIdRef.current ? msg.uploadId : undefined
                    setMessages(prev => mergeMessagesByTimestamp(
                        pendingId ? prev.filter(row => row.id !== pendingId || !row.file?.upload) : prev,
                        next,
                    ))
                    send({ type: 'mark_read', toUserId: toUserIdRef.current, seq })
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
        pendingRef.current = []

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

    // Rehydrate device-local (blocked-sender) messages for the open
    // conversation. Merged with whatever server history/live rows arrive.
    useEffect(() => {
        if (!toUserId || !viewerId) return
        const local = readLocalMessages(viewerId, toUserId)
        if (local.length > 0) {
            setMessages(prev => mergeMessagesByTimestamp(prev, local))
        }
    }, [toUserId, viewerId])

    function startUpload(file: File, caption: string, peer: string) {
        const id = createLocalMessageId()
        const from = viewerIdRef.current ?? ""
        const preview = URL.createObjectURL(file)
        const controller = new AbortController()
        const current = () => toUserIdRef.current === peer && viewerIdRef.current === from
        const remove = () => {
            URL.revokeObjectURL(preview)
            setMessages(rows => rows.filter(row => row.id !== id))
        }
        const upload = {
            loaded: 0, failed: false,
            cancel() { controller.abort(); remove() },
            retry() { remove(); startUpload(file, caption, peer) },
        }
        const row: MessageContext = {
            id, from, seq: 0, createdAt: new Date().toISOString(),
            file: { mediaId: id, fileName: file.name, size: file.size, mimeType: file.type,
                fileUrl: preview, thumbUrl: "", caption, upload },
        }
        setMessages(rows => [...rows, row])
        function update(loaded: number, failed = false) {
            if (!current() || controller.signal.aborted) return
            setMessages(rows => rows.map(item => item.id === id && item.file
                ? { ...item, file: { ...item.file, upload: { ...upload, loaded, failed } } }
                : item))
        }
        void uploadMediaFile(file, caption, peer, controller.signal, update, id).then(remove).catch(() => {
            URL.revokeObjectURL(preview)
            update(0, true)
        })
    }

    const sendMessage: SendMessage = async (text, files, record) => {
        if (!text && !record && !files?.length) return;
        if (!toUserId) throw new Error('toUserId is not set');
        const ws = wsRef.current
        const viewer = viewerIdRef.current

        const attachments = uploadFilesFrom(files, record)
        if (attachments.length) {
            attachments.forEach((file, i) => startUpload(file, i === 0 ? text ?? "" : "", toUserId))
            return
        }

        let localId: string | undefined
        let localTimestamp: number | undefined

        if (text) {
            // Optimistic local copy: rendered immediately and persisted on this
            // device. A normal server echo (seq > 0) replaces it; a blocked
            // send's synthetic echo (seq 0) leaves it local-only at "sent".
            localId = createLocalMessageId()
            localTimestamp = Date.now()
            const localMessage: MessageContext = {
                id: localId,
                from: viewer ?? '',
                text,
                seq: 0,
                createdAt: new Date(localTimestamp).toISOString(),
                status: 'sent',
                localOnly: true,
            }
            if (viewer) {
                addLocalMessage(viewer, toUserId, localMessage)
                setMessages(prev => mergeMessagesByTimestamp(prev, [localMessage]))
            }
        }

        if (!ws || ws.readyState !== WebSocket.OPEN) {
            // Not connected yet; replay these once the socket opens.
            pendingRef.current.push({
                text,
                userId: toUserId,
                ...(localId ? { id: localId } : {}),
                ...(localTimestamp ? { timestamp: localTimestamp } : {}),
            })
            return
        }

        if (text && localId) {
            // Sending normal text (UTF-8) messages in JSON format
            ws.send(JSON.stringify({
                type: 'message',
                text,
                toUserId,
                id: localId,
                timestamp: localTimestamp,
            }));
        }
    }

    // bring the file urls when user click on the file
    const showMediaFiles = (mediaId: string) => {
        if (!toUserId) throw new Error('toUserId is not set');
        return retriveMedia(mediaId);
    }

    // Drop the live rows and this device's local-only messages. Used after
    // "clear chat" / "delete chat"; ChatProvider also refreshes HTTP history.
    const refreshMessages = () => {
        clearLocalMessages(viewerIdRef.current, toUserIdRef.current)
        setMessages([])
        seenIdsRef.current = new Set()
    }

    return ({ sendMessage, showMediaFiles, refreshMessages, messages, connection });
}

export default RoomConnection;
