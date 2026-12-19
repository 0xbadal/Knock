import mqtt from 'mqtt'
import { randomUUID } from 'crypto'
import { WebSocket, WebSocketServer } from 'ws'
import { clients, connections, roomIdSubs } from './interfaces'

/**
 * @dev The single home for the long-lived WebSocket/MQTT objects.
 *
 * Every handler imports them from here. They are module singletons, not globals:
 * a bare `wss`/`mqttClient` reference inside another module is a `ReferenceError`
 * at runtime, which `tsc` reports as TS2304.
 */

const BROKER = process.env.BROKER || '127.0.0.1'
const BROKER_PORT = process.env.BROKER_PORT || 1883

// Identifies this process on MQTT topics so an instance can ignore its own
// echo after it already delivered the event to local sockets.
export const INSTANCE_ID = randomUUID()

export const wss = new WebSocketServer({
    noServer: true,
    // Chat frames are small JSON envelopes: text only. File bytes travel over
    // HTTP (/api/users/uploadFile), so a large frame is always an abuse attempt.
    maxPayload: 1024 * 1024,
})

export const mqttClient = mqtt.connect(`mqtt://${BROKER}:${BROKER_PORT}`, {
    clientId: `web-bridge-${Date.now()}`,
    keepalive: 60,
    connectTimeout: 30000,
    reconnectPeriod: 5000,
    clean: true,
})

mqttClient.on('connect', () => {
    console.log('Connected to MQTT broker')
})

mqttClient.on('error', (err) => {
    console.error('MQTT error: ', err.message, ` ,Run "mosquitto" broker in shell to resolve this!`)
})

mqttClient.on('offline', () => {
    console.log('MQTT offline...')
})

// --- Lookups --------------------------------------------------------------

export function findSocketByUserId(toUserId: string) {
    for (const [socket, info] of clients) {
        if (info.fromUserId === toUserId && socket.readyState === WebSocket.OPEN) {
            return socket
        }
    }
    return null
}

export function sendError(ws: WebSocket, message: string) {
    if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'error', message }))
    }
}

/**
 * @dev Send a user-scoped event to every authenticated socket that user owns,
 * even when the socket has not joined a conversation room. This is how an idle
 * chat page learns that an invite was accepted or a contact sent a message.
 */
export function sendToUser(userId: string, payload: unknown) {
    const sockets = connections.get(userId)
    if (!sockets?.size) return

    const data = JSON.stringify(payload)
    for (const socket of sockets) {
        if (socket.readyState === WebSocket.OPEN) socket.send(data)
    }
}

/**
 * @dev Whether the user currently has an open socket joined to this room.
 * Used to treat a message delivered into an open conversation as already read.
 */
export function isUserJoinedRoom(userId: string, roomId: string) {
    for (const [socket, info] of clients) {
        if (
            info.fromUserId === userId &&
            info.roomId === roomId &&
            socket.readyState === WebSocket.OPEN
        ) {
            return true
        }
    }
    return false
}

// --- Room fan-out ---------------------------------------------------------

const roomTopics = (roomId: string) => [
    `chat/${roomId}/+/status`,
    `chat/${roomId}/+/receive`,
]

/**
 * @dev Subscribe the shared MQTT bridge to a room exactly once and reference
 * count it: the subscription survives until the last socket in the room leaves.
 */
export function acquireRoom(roomId: string) {
    const count = roomIdSubs.get(roomId) ?? 0
    if (count === 0) {
        for (const topic of roomTopics(roomId)) mqttClient.subscribe(topic)
    }
    roomIdSubs.set(roomId, count + 1)
}

export function releaseRoom(roomId: string) {
    const count = roomIdSubs.get(roomId) ?? 0
    if (count > 1) {
        roomIdSubs.set(roomId, count - 1)
        return
    }
    roomIdSubs.delete(roomId)
    if (count === 1) {
        for (const topic of roomTopics(roomId)) mqttClient.unsubscribe(topic)
    }
}

/**
 * @dev Send a payload to every socket sitting in `roomId`. Sockets that never
 * joined (or joined another room) are skipped, so one conversation can never
 * leak into another.
 */
export function broadcastToRoom(roomId: string, payload: unknown) {
    const data = JSON.stringify(payload)
    for (const [socket, info] of clients) {
        if (info.roomId !== roomId || socket.readyState !== WebSocket.OPEN) continue
        socket.send(data)
    }
}
