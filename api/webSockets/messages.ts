import type { WebSocket } from 'ws'
import { v4 as uuidv4 } from 'uuid'
import db from '../controller/utils/rooms'
import { mqttClient, sendError } from './context'
import { clients, SocketVars, WsMessage } from './interfaces'
import { prisma } from '../lib/prisma'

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

    // A block in either direction silences the DM. Without this the blocked
    // user could keep writing even though the blocker's contact drawer says
    // they are blocked.
    const peerId = db.getDirectRoomPeer(room, fromUserId)
    if (peerId && (await db.hasBlockBetween(fromUserId, peerId))) {
        sendError(ws, 'You cannot message this contact')
        return
    }

    const id = uuidv4()
    prisma.$transaction(async (tx) => {

        const seq = await db.getNextRoomSeq(tx, room)
        const timestamp = Date.now()

        // Persist first: if MQTT is down the message still exists for backfill.
        await db.insertMessage({
            id,
            roomId: room,
            fromId: fromUserId,
            text,
            seq,
            timestamp: new Date(timestamp),
        })

        // Publish under the wildcard the room subscribed to (chat/<room>/+/receive)
        // so the broker echoes it back to every socket in the room, us included.
        // The middle segment is the user id, not the username: usernames are
        // user-controlled and may contain '/', '+', '#' and break the topic.
        mqttClient.publish(`chat/${room}/${fromUserId}/receive`, JSON.stringify({
            id,
            from: fromUserId,
            text,
            seq,
            timestamp,
        }), { qos: 1 })
    });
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

    const beforeSeq = Number(msg.beforeSeq)
    const lastSeq = Number(msg.lastSeq ?? 0)

    // A one-sided "clear chat" stores the room seq at clear time; anything at
    // or below it must stay hidden for this user, including after a reconnect.
    const fromUserId = SocketVars.get(ws)?.userId
    const cleared = fromUserId
        ? await prisma.chatClear.findUnique({
            where: { userId_roomId: { userId: fromUserId, roomId: info.roomId } },
            select: { clearedUpToSeq: true },
        })
        : null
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
