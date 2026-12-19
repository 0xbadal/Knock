import { WebSocket } from 'ws'
import db from '../controller/utils/rooms'
import { acquireRoom, releaseRoom, sendError } from './context'
import {
    clients,
    connections,
    PresenceStatus,
    presenceStore,
    SocketVars,
    userIdBySocket,
    WsMessage,
} from './interfaces'
import { broadcastPresenceUpdate } from './Tracker/presence'

export async function handleJoin(ws: WebSocket, msg: WsMessage) {
    const fromUserId = SocketVars.get(ws)?.userId
    if (!fromUserId) {
        sendError(ws, 'Not authenticated')
        return
    }

    // The room is always derived from the verified identity, never trusted
    // blindly: a DM is the sorted pair, a group is a member-checked roomId.
    const targetUserId = typeof msg.toUserId === 'string' ? msg.toUserId.trim() : ''
    let room: string

    if (targetUserId) {
        room =
            targetUserId === fromUserId
                ? db.getPersonalRoomId(fromUserId)
                : db.getDirectRoomId(fromUserId, targetUserId)
    } else if (msg.roomId) {
        room = msg.roomId
    } else {
        sendError(ws, 'Missing room identifier')
        return
    }

    if (!(await db.isUserInRoom(room, fromUserId))) {
        sendError(ws, 'Not authorized for this room')
        return
    }

    const userDetails = await db.getUserDetails(fromUserId)
    const fromUsername = userDetails.username || fromUserId

    const existing = clients.get(ws)
    if (existing?.roomId !== room) {
        if (existing) releaseRoom(existing.roomId)
        acquireRoom(room)
    }

    clients.set(ws, {
        fromUsername,
        roomId: room,
        fromUserId,
        toUserId: targetUserId || fromUserId,
        statusTopic: '',
    })

    // Ack the join. The client uses this to request its first history page.
    // `toUserId` (the peer, or self for personal/group joins) lets a client
    // ignore a stale ack from a conversation it already switched away from.
    ws.send(JSON.stringify({
        type: 'status',
        user: fromUsername,
        status: 'Online',
        toUserId: targetUserId || fromUserId,
    }))

    // Tell the rest of the room. `user-joined` is informational only.
    for (const [socket, info] of clients) {
        if (socket === ws || info.roomId !== room) continue
        if (socket.readyState !== WebSocket.OPEN) continue
        socket.send(JSON.stringify({ type: 'user-joined', fromUserId, username: fromUsername }))
    }
}

/**
 * @dev Stop routing room broadcasts to a socket without closing it. Used when
 * no conversation is open so its sidebar still receives user-scoped events
 * without treating messages in the previous room as already read.
 */
export function handleLeave(ws: WebSocket) {
    const info = clients.get(ws)
    if (!info) return

    clients.delete(ws)
    releaseRoom(info.roomId)

    for (const [socket, other] of clients) {
        if (socket === ws || other.roomId !== info.roomId) continue
        if (socket.readyState !== WebSocket.OPEN) continue
        socket.send(JSON.stringify({ type: 'user-left', userId: info.fromUserId }))
    }
}

/**
 * @dev When a WebSocket closes, update presence and drop every per-connection
 * record. A user is only marked offline when their last connection closes
 * (multiple browser tabs share one presence entry).
 */
export function handleDisconnect(ws: WebSocket) {
    const vars = SocketVars.get(ws)
    const info = clients.get(ws)
    const userId = vars?.userId ?? userIdBySocket.get(ws)

    try {
        if (userId) {
            const sockets = connections.get(userId)

            if (sockets) {
                sockets.delete(ws)

                if (sockets.size === 0) {
                    connections.delete(userId)

                    const presence = presenceStore.get(userId)
                    if (presence) {
                        presenceStore.set(userId, {
                            ...presence,
                            status: PresenceStatus.OFFLINE,
                            lastSeen: new Date().toISOString(),
                            connectionCount: 0,
                        })
                        void broadcastPresenceUpdate(userId)
                    }

                    console.log(`User went offline: ${userId}`)
                } else {
                    const presence = presenceStore.get(userId)
                    if (presence) {
                        presenceStore.set(userId, {
                            ...presence,
                            lastSeen: new Date().toISOString(),
                            connectionCount: sockets.size,
                        })
                    }

                    console.log(`User connection closed: ${userId} (${sockets.size} remaining)`)
                }
            }
        }

        if (info) {
            // The socket held exactly one room reference (acquired in handleJoin).
            releaseRoom(info.roomId)

            for (const [socket, other] of clients) {
                if (socket === ws || other.roomId !== info.roomId) continue
                if (socket.readyState !== WebSocket.OPEN) continue
                socket.send(JSON.stringify({ type: 'user-left', userId: info.fromUserId }))
            }
        }
    } finally {
        // Clean up even if the socket never joined: otherwise the maps and
        // the room reference count leak for the life of the process.
        SocketVars.delete(ws)
        userIdBySocket.delete(ws)
        clients.delete(ws)
    }
}
