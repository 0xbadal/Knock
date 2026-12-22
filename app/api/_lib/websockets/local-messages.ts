import type { MessageContext } from "../interfaces"

/**
 * Device-local storage for messages the sender believes were sent.
 *
 * Every outgoing text message is written here (keyed by viewer + peer) before
 * the server responds, so it survives a reload. When the server echoes the
 * same message id with a real `seq`, the local copy is removed and the server
 * row takes over. When the pair is blocked the server never persists the
 * message; its synthetic echo uses `seq: 0`, so the local copy stays here and
 * remains visible only in this browser/device.
 */

const STORAGE_PREFIX = "knock:local-messages:v1"

export type LocalMessage = MessageContext & {
    seq: 0
    status: "sent"
    localOnly: true
}

export type LocalStorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">

export function localMessagesKey(viewerId: string, peerId: string): string {
    return `${STORAGE_PREFIX}:${encodeURIComponent(viewerId)}:${encodeURIComponent(peerId)}`
}

function defaultStorage(): LocalStorageLike | null {
    try {
        return typeof window !== "undefined" ? window.localStorage : null
    } catch {
        return null
    }
}

export function createLocalMessageId(): string {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID()
    }
    return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null
}

function normalizeLocalMessage(value: unknown): LocalMessage | null {
    if (!isRecord(value)) return null
    if (typeof value.id !== "string" || !value.id) return null
    if (typeof value.from !== "string") return null
    if (typeof value.text !== "string") return null
    if (typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt))) return null

    // Local-only entries are always a plain sent text message. Never restore
    // a delivered/read status for a message the server discarded.
    return {
        id: value.id,
        from: value.from,
        text: value.text,
        seq: 0,
        createdAt: value.createdAt,
        status: "sent",
        localOnly: true,
    }
}

export function readLocalMessages(
    viewerId: string | null | undefined,
    peerId: string | null | undefined,
    storage: LocalStorageLike | null = defaultStorage(),
): LocalMessage[] {
    if (!viewerId || !peerId || !storage) return []
    try {
        const raw = storage.getItem(localMessagesKey(viewerId, peerId))
        if (!raw) return []
        const parsed: unknown = JSON.parse(raw)
        if (!Array.isArray(parsed)) return []
        return parsed
            .map(normalizeLocalMessage)
            .filter((message): message is LocalMessage => message !== null)
    } catch {
        return []
    }
}

function writeLocalMessages(
    viewerId: string,
    peerId: string,
    messages: LocalMessage[],
    storage: LocalStorageLike | null,
): void {
    if (!storage) return
    const key = localMessagesKey(viewerId, peerId)
    try {
        if (messages.length === 0) {
            storage.removeItem(key)
        } else {
            storage.setItem(key, JSON.stringify(messages))
        }
    } catch {
        // Storage can be unavailable/full (private mode): the in-memory
        // timeline still shows the optimistic message.
    }
}

export function addLocalMessage(
    viewerId: string | null | undefined,
    peerId: string | null | undefined,
    message: MessageContext,
    storage: LocalStorageLike | null = defaultStorage(),
): LocalMessage[] {
    if (!viewerId || !peerId) return []
    const local: LocalMessage = {
        id: message.id,
        from: message.from,
        text: message.text ?? "",
        seq: 0,
        createdAt: message.createdAt,
        status: "sent",
        localOnly: true,
    }
    const existing = readLocalMessages(viewerId, peerId, storage)
    const byId = new Map<string, LocalMessage>()
    for (const item of existing) byId.set(item.id, item)
    byId.set(local.id, local)
    const next = [...byId.values()]
    writeLocalMessages(viewerId, peerId, next, storage)
    return next
}

export function removeLocalMessages(
    viewerId: string | null | undefined,
    peerId: string | null | undefined,
    messageIds: Iterable<string>,
    storage: LocalStorageLike | null = defaultStorage(),
): LocalMessage[] {
    if (!viewerId || !peerId) return []
    const ids = new Set(messageIds)
    if (ids.size === 0) return readLocalMessages(viewerId, peerId, storage)
    const existing = readLocalMessages(viewerId, peerId, storage)
    const next = existing.filter((message) => !ids.has(message.id))
    if (next.length !== existing.length) {
        writeLocalMessages(viewerId, peerId, next, storage)
    }
    return next
}

export function clearLocalMessages(
    viewerId: string | null | undefined,
    peerId: string | null | undefined,
    storage: LocalStorageLike | null = defaultStorage(),
): void {
    if (!viewerId || !peerId || !storage) return
    try {
        storage.removeItem(localMessagesKey(viewerId, peerId))
    } catch {
        // ignore
    }
}

export function messageTimestamp(message: MessageContext): number {
    const parsed = Date.parse(message.createdAt)
    return Number.isFinite(parsed) ? parsed : 0
}

export function sortMessagesByTimestamp(messages: MessageContext[]): MessageContext[] {
    return [...messages].sort((a, b) => {
        const aPersisted = a.seq > 0
        const bPersisted = b.seq > 0

        // Persisted rows (text and media alike) share one monotonic per-room
        // `seq`, which is the only ordering that survives clock/timezone skew
        // between DB defaults, Node timestamps and optimistic local rows.
        if (aPersisted && bPersisted && a.seq !== b.seq) {
            return a.seq - b.seq
        }

        const at = messageTimestamp(a)
        const bt = messageTimestamp(b)
        if (at !== bt) return at - bt
        if (a.seq !== b.seq) return a.seq - b.seq
        return a.id.localeCompare(b.id)
    })
}

/**
 * Merge local-only and server messages by timestamp, deduping by id.
 * Incoming (later list) wins for the same id, so a server echo/history row
 * replaces the optimistic local entry.
 */
export function mergeMessagesByTimestamp(
    existing: MessageContext[],
    incoming: MessageContext[],
): MessageContext[] {
    const byId = new Map<string, MessageContext>()
    for (const message of existing) byId.set(message.id, message)
    for (const message of incoming) byId.set(message.id, message)
    return sortMessagesByTimestamp([...byId.values()])
}
