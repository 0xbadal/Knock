/**
 * @dev Track user presence: whether they are online, away, busy or offline.
 * Clients subscribe to the specific users they care about instead of receiving
 * every presence change.
 */

import type { WebSocket } from 'ws'
import { sendError, wss } from '../context'
import { MessageTypes, PresenceEntry, PresenceStatus, presenceStore, SocketVars } from '../interfaces'

/** Collapse a client-supplied value into a clean list of user ids. */
function cleanUserIds(userIds: unknown): string[] {
    if (!Array.isArray(userIds)) return []
    return userIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
}

function presenceOf(userId: string): PresenceEntry {
    return presenceStore.get(userId) ?? {
        userId,
        status: PresenceStatus.OFFLINE,
        lastSeen: null,
        connectedAt: '',
        connectionCount: 0,
    }
}

export function handleSubscribe(ws: WebSocket, userIds: unknown) {
    const vars = SocketVars.get(ws)

    if (!vars?.userId) {
        sendError(ws, 'Not authenticated')
        return
    }

    if (!Array.isArray(userIds)) {
        sendError(ws, 'userIds must be an array')
        return
    }

    const ids = cleanUserIds(userIds)
    for (const userId of ids) vars.subscribedUsers.add(userId)

    ws.send(JSON.stringify({
        type: MessageTypes.PRESENCE_LIST,
        presences: ids.map(presenceOf),
    }))
}

export function handleUnsubscribe(ws: WebSocket, userIds: unknown) {
    const vars = SocketVars.get(ws)

    if (!Array.isArray(userIds)) {
        sendError(ws, 'userIds must be an array')
        return
    }

    for (const userId of cleanUserIds(userIds)) vars?.subscribedUsers.delete(userId)
}

// Get presence for specific users without subscribing
export function handleGetPresence(ws: WebSocket, userIds: unknown) {
    const vars = SocketVars.get(ws)

    if (!vars?.userId) {
        sendError(ws, 'Not authenticated')
        return
    }

    if (!Array.isArray(userIds)) {
        sendError(ws, 'userIds must be an array')
        return
    }

    ws.send(JSON.stringify({
        type: MessageTypes.PRESENCE_LIST,
        presences: cleanUserIds(userIds).map(presenceOf),
    }))
}

/**
 * @dev When a user's presence changes, notify subscribers and the user's own
 * other tabs.
 */
export function broadcastPresenceUpdate(userId: string) {
    const presence = presenceStore.get(userId)
    if (!presence) return

    const updateStr = JSON.stringify({
        type: MessageTypes.PRESENCE_UPDATE,
        presence,
    })

    for (const ws of wss.clients) {
        if (ws.readyState !== ws.OPEN) continue

        const vars = SocketVars.get(ws)
        if (!vars) continue

        if (vars.subscribedUsers.has(userId) || vars.userId === userId) {
            ws.send(updateStr)
        }
    }
}
