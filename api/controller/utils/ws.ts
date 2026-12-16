import { broadcastToRoom } from '@/api/webSockets/context'

/**
 * @dev Broadcast a payload to one room.
 *
 * This is the entry point HTTP routes use when an action happens outside the
 * socket (e.g. a file upload). A room is required: an unscoped broadcast would
 * send one conversation's data to every connected user.
 */
export function broadcast(payload: unknown, roomId: string) {
  broadcastToRoom(roomId, payload)
}
