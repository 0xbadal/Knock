import type { WebSocket } from 'ws'
import { wss } from '../context'
import { presenceStore, SocketVars } from '../interfaces'

/**
 * @dev Network issues can cause connections to become stale without triggering
 * a close event, so the server pings every socket and terminates the ones that
 * stop answering pongs.
 */

// Heartbeat interval for detecting dead connections (30 seconds)
export const HEARTBEAT_INTERVAL = 30_000

const heartbeatChecker = setInterval(() => {
    for (const ws of wss.clients) {
        const vars = SocketVars.get(ws)
        if (!vars) continue

        if (!vars.isAlive) {
            console.log(`Terminating dead connection: ${vars.sessionId}`)
            ws.terminate()
            continue
        }

        vars.isAlive = false
        ws.ping()
    }
}, HEARTBEAT_INTERVAL)

export function stopHeartbeatChecker() {
    clearInterval(heartbeatChecker)
}

wss.on('close', stopHeartbeatChecker)

/**
 * @dev Handle client heartbeat messages.
 */
export function handleHeartbeat(ws: WebSocket) {
    const vars = SocketVars.get(ws)
    if (!vars?.userId) return

    vars.isAlive = true

    const presence = presenceStore.get(vars.userId)
    if (presence) {
        presenceStore.set(vars.userId, {
            ...presence,
            lastSeen: new Date().toISOString(),
        })
    }

    ws.send(JSON.stringify({
        type: 'heartbeat_ack',
        timestamp: new Date().toISOString(),
    }))
}
