import { WebSocket } from 'ws'
import { v4 as uuidv4 } from 'uuid'
import db from '../controller/utils/rooms'
import { prisma } from '../lib/prisma'
import {
    broadcastToRoom,
    INSTANCE_ID,
    isUserJoinedRoom,
    mqttClient,
    sendError,
    sendToUser,
} from './context'
import { clients, SocketVars, WsMessage } from './interfaces'

/**
 * @dev Persist and fan out one text message.
 *
 * Order matters: the row is written before publishing, so a message survives an
 * MQTT outage and the client's history backfill still sees it.
 */
export async function handleMessage(ws: WebSocket, msg: WsMessage) {
    const fromUserId = SocketVars.get(ws)?.userId
    if (!fromUserId) {
        sendError(ws, 'Not authenticated')
        return
    }

    // Everything below requires a successful join first.
    const info = clients.get(ws)
    if (!info) {
        sendError(ws, 'Join a room first')
        return
    }

    const text = typeof msg.text === 'string' ? msg.text : ''
    if (!text.trim()) return

    const room = info.roomId
    if (!(await db.isUserInRoom(room, fromUserId))) {
        sendError(ws, 'Not in room')
        return
    }

    // Keep a valid client-supplied id so the optimistic local bubble and the
    // server echo dedupe; fall back to a server uuid for older clients.
    const id = typeof msg.id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(msg.id)
        ? msg.id
        : uuidv4()
    const clientTimestamp = typeof msg.timestamp === 'number'
        && Number.isFinite(msg.timestamp)
        && msg.timestamp > 0
        ? Math.floor(msg.timestamp)
        : undefined

    // A block in either direction silences the DM. This check happens BEFORE
    // any persistence, read cursor update, restore event, broadcast, MQTT
    // publish or log. The blocked send gets the same successful shape and no
    // indication why it was discarded; the recipient sees nothing at all.
    const peerId = db.getDirectRoomPeer(room, fromUserId)
    if (peerId && (await db.hasBlockBetween(fromUserId, peerId))) {
        const timestamp = clientTimestamp ?? Date.now()
        if (ws.readyState === WebSocket.OPEN) {
            // Sender-only synthetic echo (seq 0 marks it local-only on the
            // client). Nothing is stored, queued or replayed.
            ws.send(JSON.stringify({
                type: 'message',
                id,
                from: fromUserId,
                text,
                seq: 0,
                timestamp,
            }))
            ws.send(JSON.stringify({
                type: 'inbox_updated',
                roomId: room,
                peerId,
                from: fromUserId,
                seq: 0,
                timestamp,
            }))
        }
        return
    }

    const timestamp = Date.now()

    // One transaction owns both the seq allocation and the insert (see
    // insertMessage). Nothing else may open a transaction touching this room's
    // counter row, or the two deadlock on its lock.
    let saved: { id: string; seq: number; createdAt: Date }
    try {
        saved = await db.insertMessage({
            id,
            roomId: room,
            fromId: fromUserId,
            text,
            timestamp: new Date(timestamp),
        })
    } catch (err) {
        console.error('Failed to persist message:', err instanceof Error ? err.message : err)
        sendError(ws, 'Could not send message')
        return
    }

    // If the recipient previously deleted this chat while the sender kept the
    // contact, this new message starts a fresh conversation for the recipient.
    // Their clear cursor stays in place, so older messages stay hidden.
    if (peerId) {
        try {
            const restored = await db.ensureContactForRecipient(peerId, fromUserId, room)
            if (restored) {
                sendToUser(peerId, {
                    type: 'contacts_changed',
                    roomId: room,
                    peerId: fromUserId,
                })
            }
        } catch (err) {
            console.error('Failed to restore recipient contact:', err instanceof Error ? err.message : err)
        }
    }

    // Fan out only after the row is committed, so nobody receives a seq that a
    // rollback would erase.
    const frame = {
        type: 'message',
        id: saved.id,
        from: fromUserId,
        text,
        seq: saved.seq,
        timestamp: saved.createdAt.getTime(),
    }

    // The sender is looking at this conversation. A recipient whose socket is
    // already joined to this room is also viewing it, so their read cursor can
    // advance before the sidebar notification goes out. Keeping that check on
    // the server avoids an unread flash in the open chat.
    await db.markRoomRead(room, fromUserId, saved.seq).catch((err) => {
        console.error('Failed to mark sender read:', err)
    })
    if (peerId && isUserJoinedRoom(peerId, room)) {
        await db.markRoomRead(room, peerId, saved.seq).catch((err) => {
            console.error('Failed to mark recipient read:', err)
        })
    }

    // Deliver to sockets connected to this process immediately. Recipients must
    // not depend on the MQTT broker being reachable for live delivery; if it is
    // down, `publish` below only queues the packet and never echoes it back.
    broadcastToRoom(room, frame)

    // User-scoped notifications also reach sockets that are not joined to this
    // conversation yet, so their sidebar/list updates without a refresh.
    const inboxEvent = {
        type: 'inbox_updated',
        roomId: room,
        peerId: peerId ?? null,
        from: fromUserId,
        seq: saved.seq,
        timestamp: saved.createdAt.getTime(),
    }
    sendToUser(fromUserId, inboxEvent)
    if (peerId) sendToUser(peerId, inboxEvent)

    // Also publish for other server instances bridged through MQTT. The
    // wildcard subscription is `chat/<room>/+/receive`, so the middle segment
    // is the user id (usernames may contain '/', '+', '#'). `origin` lets this
    // instance skip its own echo, which it already delivered above.
    mqttClient.publish(`chat/${room}/${fromUserId}/receive`, JSON.stringify({
        ...frame,
        origin: INSTANCE_ID,
    }), { qos: 1 })
}

/**
 * @dev Advance the caller's read cursor for a conversation and refresh their
 * other open tabs. Called after a chat is opened or a live message is seen.
 */
export async function handleMarkRead(ws: WebSocket, msg: WsMessage) {
    const userId = SocketVars.get(ws)?.userId
    if (!userId) {
        sendError(ws, 'Not authenticated')
        return
    }

    const targetUserId = typeof msg.toUserId === 'string' ? msg.toUserId.trim() : ''
    let room: string | null = null
    if (targetUserId) {
        room = targetUserId === userId
            ? db.getPersonalRoomId(userId)
            : db.getDirectRoomId(userId, targetUserId)
    } else if (msg.roomId) {
        room = msg.roomId
    }

    if (!room || !(await db.isUserInRoom(room, userId))) {
        sendError(ws, 'Not authorized for this room')
        return
    }

    const requested = typeof msg.seq === 'number' && Number.isFinite(msg.seq)
        ? msg.seq
        : undefined
    const result = await db.markRoomRead(room, userId, requested)

    if (result.changed) {
        sendToUser(userId, {
            type: 'inbox_updated',
            roomId: room,
            peerId: targetUserId && targetUserId !== userId ? targetUserId : null,
            seq: result.lastReadSeq,
            timestamp: Date.now(),
        })
    }
}

/**
 * @dev Send a page of history to the client.
 */
export async function handleHistory(ws: WebSocket, msg: WsMessage) {
    const limit = 50
    const info = clients.get(ws)
    if (!info) {
        sendError(ws, 'Join a room first')
        return
    }

    const fromUserId = SocketVars.get(ws)?.userId
    if (!fromUserId) {
        sendError(ws, 'Not authenticated')
        return
    }
    // Re-check on every read: a contact deleted after joining must not keep
    // receiving history from this room.
    if (!(await db.isUserInRoom(info.roomId, fromUserId))) {
        sendError(ws, 'Not authorized for this room')
        return
    }

    const beforeSeq = Number(msg.beforeSeq)
    const lastSeq = Number(msg.lastSeq ?? 0)

    // A one-sided "clear chat" stores the room seq at clear time; anything at
    // or below it must stay hidden for this user, including after a reconnect.
    const cleared = await prisma.chatClear.findUnique({
        where: { userId_roomId: { userId: fromUserId, roomId: info.roomId } },
        select: { clearedUpToSeq: true },
    })
    const afterSeq = cleared?.clearedUpToSeq ?? 0

    // Older page: walk backwards from the oldest message the client
    // already has (scroll-to-top pagination).
    if (Number.isFinite(beforeSeq) && beforeSeq > 0) {
        const page = await db.getMessagesBefore(info.roomId, beforeSeq, limit, afterSeq)
        ws.send(JSON.stringify({ type: 'history', messages: page.messages, hasMore: page.hasMore }))
        return
    }

    // Forward backfill from a known seq (reconnect / gap fill).
    if (Number.isFinite(lastSeq) && lastSeq > 0) {
        const messages = await db.getMessagesAfter(info.roomId, lastSeq, afterSeq)
        ws.send(JSON.stringify({ type: 'history', messages, hasMore: messages.length >= limit }))
        return
    }

    // No cursor: open on the newest page, not the oldest one.
    const page = await db.getMessagesBefore(info.roomId, undefined, limit, afterSeq)
    ws.send(JSON.stringify({ type: 'history', messages: page.messages, hasMore: page.hasMore }))
}
