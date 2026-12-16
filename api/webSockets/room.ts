import type { WebSocket } from 'ws'
import db from '../controller/utils/rooms'
import { broadcastToRoom, findSocketByUserId, sendError } from './context'
import { clients, SocketVars, WsMessage } from './interfaces'

/**
 * @dev Group membership management.
 *
 * Both handlers require the caller to be the group creator: being a member is
 * enough to chat, not enough to add or remove other people.
 */

function callerRoom(ws: WebSocket): { room: string, fromUserId: string } | null {
    const fromUserId = SocketVars.get(ws)?.userId
    const info = clients.get(ws)
    if (!fromUserId || !info) {
        sendError(ws, 'Join a room first')
        return null
    }
    return { room: info.roomId, fromUserId }
}

export async function handleAddMember(ws: WebSocket, msg: WsMessage) {
    const ctx = callerRoom(ws)
    if (!ctx) return

    const toUserId = typeof msg.toUserId === 'string' ? msg.toUserId.trim() : ''
    if (!toUserId) {
        sendError(ws, 'toUserId is required')
        return
    }

    if (!ctx.room.startsWith('grp_')) {
        sendError(ws, 'Members can only be managed in group rooms')
        return
    }

    if (!(await db.isGroupCreator(ctx.room, ctx.fromUserId))) {
        sendError(ws, 'Only the group creator can add members')
        return
    }

    try {
        await db.addGroupMember(ctx.room, toUserId)
    } catch (e) {
        sendError(ws, e instanceof Error ? e.message : 'Could not add member')
        return
    }

    broadcastToRoom(ctx.room, { type: 'member-added', userId: toUserId })

    const targetSocket = findSocketByUserId(toUserId)
    if (targetSocket) {
        targetSocket.send(JSON.stringify({ type: 'invited', invitedBy: ctx.fromUserId }))
    }
}

export async function handleRemoveMember(ws: WebSocket, msg: WsMessage) {
    const ctx = callerRoom(ws)
    if (!ctx) return

    const toUserId = typeof msg.toUserId === 'string' ? msg.toUserId.trim() : ''
    if (!toUserId) {
        sendError(ws, 'toUserId is required')
        return
    }

    if (!ctx.room.startsWith('grp_')) {
        sendError(ws, 'Members can only be managed in group rooms')
        return
    }

    if (!(await db.isGroupCreator(ctx.room, ctx.fromUserId))) {
        sendError(ws, 'Only the group creator can remove members')
        return
    }

    try {
        await db.removeGroupMember(ctx.room, toUserId)
    } catch (e) {
        sendError(ws, e instanceof Error ? e.message : 'Could not remove member')
        return
    }

    broadcastToRoom(ctx.room, { type: 'member-removed', userId: toUserId })

    const targetSocket = findSocketByUserId(toUserId)
    if (targetSocket && clients.get(targetSocket)?.roomId === ctx.room) {
        targetSocket.send(JSON.stringify({ type: 'kicked' }))
    }
}

export async function handleCreateGroup(ws: WebSocket, msg: WsMessage) {
    const fromUserId = SocketVars.get(ws)?.userId
    if (!fromUserId) {
        sendError(ws, 'Not authenticated')
        return
    }

    const name = String(msg.name ?? '').trim()
    if (!name) {
        sendError(ws, 'Group name is required')
        return
    }
    if (name.length > 100) {
        sendError(ws, 'Group name is too long (max 100 characters)')
        return
    }

    const roomId = await db.createGroupRoom(fromUserId, name)

    // The id has to come back: without it the creator cannot join the group
    // they just made.
    ws.send(JSON.stringify({ type: 'group-created', roomId }))
}
