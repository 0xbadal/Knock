import type { WebSocket } from 'ws'
import { sendError } from './context'
import { connections, MessageTypes, PresenceStatus, presenceStore, SocketVars } from './interfaces'
import { broadcastPresenceUpdate } from './Tracker/presence'

/**
 * @dev Register a connection with presence.
 *
 * The HTTP upgrade handler has already verified the signed session cookie, so
 * `SocketVars.userId` is trusted here. there is no client-supplied token to
 * validate (and trusting one would be the bug, not the check).
 *
 * Idempotent: called on 'connection' and again if the client sends
 * `authenticate`, which only re-sends the ack.
 */
export function handleAuthenticate(ws: WebSocket) {
    const vars = SocketVars.get(ws)
    const userId = vars?.userId

    if (!userId) {
        sendError(ws, 'Not authenticated')
        return
    }

    let sockets = connections.get(userId)
    if (!sockets) {
        sockets = new Set()
        connections.set(userId, sockets)
    }

    const isNewConnection = !sockets.has(ws)
    sockets.add(ws)

    const now = new Date().toISOString()
    const existing = presenceStore.get(userId)

    presenceStore.set(userId, {
        userId,
        // Coming back from OFFLINE means online again; otherwise keep the
        // status the user chose (away/busy).
        status:
            !existing || existing.status === PresenceStatus.OFFLINE
                ? PresenceStatus.ONLINE
                : existing.status,
        lastSeen: now,
        connectedAt: existing?.connectedAt ?? now,
        connectionCount: sockets.size,
    })

    ws.send(JSON.stringify({
        type: MessageTypes.AUTHENTICATED,
        userId,
        presence: presenceStore.get(userId),
    }))

    if (isNewConnection) {
        void broadcastPresenceUpdate(userId)
        console.log(`User authenticated: ${userId} (${sockets.size} connections)`)
    }
}
