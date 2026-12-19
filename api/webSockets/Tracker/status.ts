import type { WebSocket } from 'ws'
import { sendError } from '../context'
import { PresenceStatus, presenceStore, SocketVars } from '../interfaces'
import { broadcastPresenceUpdate } from './presence'

/**
 * @dev Allows users to change their presence status and broadcasts the change
 * to interested parties.
 */
export async function handleSetStatus(ws: WebSocket, newStatus: unknown) {
    const vars = SocketVars.get(ws)
    if (!vars?.userId) {
        sendError(ws, 'Not authenticated')
        return
    }

    const validStatuses: string[] = Object.values(PresenceStatus)

    if (typeof newStatus !== 'string' || !validStatuses.includes(newStatus)) {
        sendError(ws, `Invalid status. Must be one of: ${validStatuses.join(', ')}`)
        return
    }

    // Cannot set offline manually; that state is owned by the disconnect path.
    if (newStatus === PresenceStatus.OFFLINE) {
        sendError(ws, 'Cannot manually set status to offline while connected')
        return
    }

    const presence = presenceStore.get(vars.userId)

    if (!presence) {
        sendError(ws, 'Not authenticated')
        return
    }

    presenceStore.set(vars.userId, {
        ...presence,
        status: newStatus,
        lastSeen: new Date().toISOString(),
    })

    await broadcastPresenceUpdate(vars.userId)

    ws.send(JSON.stringify({
        type: 'status_updated',
        status: newStatus,
    }))
}
