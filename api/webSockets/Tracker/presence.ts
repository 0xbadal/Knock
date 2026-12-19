/**
 * @dev Track user presence: whether they are online, away, busy or offline.
 * Clients subscribe to the specific users they care about instead of receiving
 * every presence change.
 */

import type { WebSocket } from 'ws'
import { sendError, wss } from '../context'
import db from '../../controller/utils/rooms'
import { MessageTypes, PresenceEntry, PresenceStatus, presenceStore, SocketVars } from '../interfaces'

/** Collapse a client-supplied value into a clean list of user ids. */
function cleanUserIds(userIds: unknown): string[] {
    if (!Array.isArray(userIds)) return []
    return userIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
}

function offlinePresenceOf(userId: string): PresenceEntry {
    return {
        userId,
        status: PresenceStatus.OFFLINE,
        lastSeen: null,
        connectedAt: '',
        connectionCount: 0,
    }
}

function presenceOf(userId: string): PresenceEntry {
    return presenceStore.get(userId) ?? offlinePresenceOf(userId)
}

/**
 * Presence for `ids` as visible to `viewerId`: anyone who blocked the viewer
 * is reported offline (no last seen), without announcing the block.
 */
async function visiblePresences(ids: string[], viewerId: string): Promise<PresenceEntry[]> {
    if (ids.length === 0) return []
    const blockers = await db.getUsersBlocking(viewerId)
    return ids.map((id) => blockers.has(id) ? offlinePresenceOf(id) : presenceOf(id))
}

export async function handleSubscribe(ws: WebSocket, userIds: unknown) {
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

    const presences = await visiblePresences(ids, vars.userId)
    ws.send(JSON.stringify({
        type: MessageTypes.PRESENCE_LIST,
        presences,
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
export async function handleGetPresence(ws: WebSocket, userIds: unknown) {
    const vars = SocketVars.get(ws)

    if (!vars?.userId) {
        sendError(ws, 'Not authenticated')
        return
    }

    if (!Array.isArray(userIds)) {
        sendError(ws, 'userIds must be an array')
        return
    }

    const presences = await visiblePresences(cleanUserIds(userIds), vars.userId)
    ws.send(JSON.stringify({
        type: MessageTypes.PRESENCE_LIST,
        presences,
    }))
}

/**
 * @dev When a user's presence changes, notify subscribers and the user's own
 * other tabs. Users this user blocked must not receive the update.
 */
export async function broadcastPresenceUpdate(userId: string) {
    const presence = presenceStore.get(userId)
    if (!presence) return

    let blockedViewers: Set<string>
    try {
        blockedViewers = await db.getBlockedByUser(userId)
    } catch {
        // Presence is best-effort; never leak a blocked user's update if the
        // lookup fails.
        return
    }

    const updateStr = JSON.stringify({
        type: MessageTypes.PRESENCE_UPDATE,
        presence,
    })

    for (const ws of wss.clients) {
        if (ws.readyState !== ws.OPEN) continue

        const vars = SocketVars.get(ws)
        if (!vars) continue
        if (vars.userId !== userId && blockedViewers.has(vars.userId)) continue

        if (vars.subscribedUsers.has(userId) || vars.userId === userId) {
            ws.send(updateStr)
        }
    }
}
