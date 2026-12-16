"use client"

import type { SendMessage } from '@/components/features/Message/interfaces';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react'
import { retriveMedia, uploadMediaFile } from './nodejs/upload-file';
import { MessageContext, MessageProps, RoomConnectionProps, UploadedFileProps } from './interfaces';

// Must match the page size the API returns for `type: 'history'`.
const PAGE_SIZE = 50

export function RoomConnection({ toUserId }: RoomConnectionProps) {
    const [messages, setMessages] = useState<MessageContext[]>([]);
    const [uploadedFiles, setUploadedFiles] = useState<UploadedFileProps[]>([]);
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

            // Sending message from client to server
            socket.onopen = () => {
                try {
                    if (!toUserId) throw new Error('toUserId is not set');
                    socket.send(JSON.stringify({ type: 'join', toUserId: toUserId }));
                    pendingRef.current.forEach((data) => {
                        socket.send(JSON.stringify({ type: 'join', text: data.text, toUserId: data.userId }));
                        uploadMediaFile(data.files ?? [], data.text, toUserId);
                    });
                    pendingRef.current = []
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
                    // Ack of our own join. Open on the newest page; older pages
                    // come from `loadMore` as the user scrolls up.
                    if (!historyRequestedRef.current) {
                        historyRequestedRef.current = true
                        historyLoadingRef.current = true
                        socket.send(JSON.stringify({ type: 'history' }))
                    }
                    if (socket.OPEN) setConnection(true);
                    return
                }

                if (msg.type === 'media_uploaded') {
                    // if upload succeed accept, WebSocket notification (metadata only)
                    if (msg.success === true) {
                        // store the msg data 
                        const file = msg.files[0];
                        const newMsg = {
                            id: msg.id,
                            from: msg.from,
                            seq: msg.seq,
                            file: {
                                mediaId: file.mediaId,
                                mimeType: file.mimeType,
                                size: file.size,
                                fileName: file.fileName,
                                fileUrl: file.fileUrl,
                                thumbUrl: file.thumbUrl
                            },
                            createdAt: msg.timestamp,
                        };
                        setMessages(prev => [...prev, newMsg]);
                        return
                    } else {
                        // otherwise, we will show error on sender file 
                    }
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

    const sendMessage: SendMessage = async (text, files, record) => {
        if (!text && !record && !files?.length) return;
        if (!toUserId) throw new Error('toUserId is not set');
        const ws = wsRef.current
        const data = {
            text: text,
            files: files,
            form: record,
            userId: toUserId
        }

        if (!ws || ws.readyState !== WebSocket.OPEN) {
            // Not connected yet, replay these once the socket opens.
            pendingRef.current.push(data)
            return
        }

        if (text) {
            // Sending normal text (UTF-8) messages in JSON format
            ws.send(JSON.stringify({ type: 'message', text: text, userId: toUserId }));
        }

        if (files && files.length > 0) {
            // Sending file such as images, videos, docs etc.
            const THRESHOLD = 100 * 1024 * 1024;
            const file = files[0];
            // jush show the uploaded file to sender ui, if success, it's good if not just show somekind of error message on file ui. 
            if (file.size < THRESHOLD) {
                const result = await uploadMediaFile(files, text ?? "", toUserId);
            } else {
                // implement later 
                // sending large file directly to S3 cloud service
            }
        }
    }

    // bring the file urls when user click on the file
    const showMediaFiles = (mediaId: string,) => {
        if (!toUserId) throw new Error('toUserId is not set');
        retriveMedia(mediaId);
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

    return ({ sendMessage, showMediaFiles, loadMore, messages, uploadedFiles, connection, loadingMore, hasMore });
}

export default RoomConnection;
