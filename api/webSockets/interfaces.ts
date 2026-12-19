import type { WebSocket } from 'ws'

// --- Registries -----------------------------------------------------------

export const clients = new Map<WebSocket, SocketInfo>()

// Identity is established while upgrading, before 'connection' fires.
export const userIdBySocket = new WeakMap<WebSocket, string>()

// The bridge shares one MQTT connection across every websocket client, so a
// roomId is subscribed once and reference-counted: every socket in the roomId
// receives its messages, and the subscription survives until the last one leaves.
export const roomIdSubs = new Map<string, number>()

// Presence data for every user we have seen connect.
export const presenceStore = new Map<string, PresenceEntry>()

// All WebSocket connections for a user, so multi-tab stays a single presence.
export const connections = new Map<string, Set<WebSocket>>()

// Per-connection state. `userId` is only absent before the connection is set up.
export const SocketVars = new Map<WebSocket, SocketVariables>()

// Presence status constants
export const PresenceStatus = {
    ONLINE: 'online',
    AWAY: 'away',
    BUSY: 'busy',
    OFFLINE: 'offline',
}

/**
 * @dev Store WebSocket connections mapped to user IDs
 * When a user has the same application open in multiple browser tabs, all tabs share the same
 * presence status, and the user only goes offline when all connections close.
 */
export interface SocketVariables {
    sessionId: string
    userId: string
    isAlive: boolean
    subscribedUsers: Set<string>
}

export type SocketInfo = {
    fromUsername: string
    fromUserId: string
    toUserId: string
    roomId: string
    statusTopic: string
}

export type PresenceEntry = {
    userId: string
    status: string
    lastSeen: string | null
    connectedAt: string
    connectionCount: number
}

// Everything a client may send us. Kept loose on purpose: each handler
// validates the fields it actually needs.
export type WsMessage = {
    type: string

    // join / member management
    toUserId?: string
    roomId?: string

    // message / read cursor
    text?: string
    seq?: number
    // Optional client-supplied id/timestamp so the optimistic local row and
    // the server echo share one identity.
    id?: string
    timestamp?: number

    // history
    beforeSeq?: number
    lastSeq?: number

    // create_group
    name?: string

    // presence
    userIds?: string[]
    status?: string
}

// What we publish to the broker and read back.
export type MqttPayload = {
    id?: string
    from?: string
    text?: string
    seq?: number
    timestamp?: number
    status?: string
    origin?: string
}

// Message types for the presence protocol
export const MessageTypes = {
    // Client to server
    JOIN: 'join',
    LEAVE: 'leave',
    MESSAGE: 'message',
    MARK_READ: 'mark_read',
    HISTORY: 'history',
    REMOVE_MEMBER: 'remove_member',
    ADD_MEMBER: 'add_member',
    CREATE_GROUP: 'create_group',

    AUTHENTICATE: 'authenticate',
    SET_STATUS: 'set_status',
    HEARTBEAT: 'heartbeat',
    GET_PRESENCE: 'get_presence',
    SUBSCRIBE: 'subscribe',
    UNSUBSCRIBE: 'unsubscribe',

    // Server to client
    PRESENCE_UPDATE: 'presence_update',
    PRESENCE_LIST: 'presence_list',
    ERROR: 'error',
    AUTHENTICATED: 'authenticated',
}
