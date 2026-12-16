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

    // Older page: walk backwards from the oldest message the client
    // already has (scroll-to-top pagination).
    if (Number.isFinite(beforeSeq) && beforeSeq > 0) {
        const page = await db.getMessagesBefore(info.roomId, beforeSeq, limit)
        ws.send(JSON.stringify({ type: 'history', messages: page.messages, hasMore: page.hasMore }))
        return
    }

    // Forward backfill from a known seq (reconnect / gap fill).
    if (Number.isFinite(lastSeq) && lastSeq > 0) {
        const messages = await db.getMessagesAfter(info.roomId, lastSeq)
        ws.send(JSON.stringify({ type: 'history', messages, hasMore: messages.length >= limit }))
        return
    }

    // No cursor: open on the newest page, not the oldest one.
    const page = await db.getMessagesBefore(info.roomId, undefined, limit)
    ws.send(JSON.stringify({ type: 'history', messages: page.messages, hasMore: page.hasMore }))
}
