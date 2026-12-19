import { v4 as uuidv4 } from 'uuid';
import { prisma } from '../../lib/prisma.ts';
import type { Prisma } from '../../generated/prisma/client.ts';

// --- Rooms ---

type userData = {
    username: string;
    error?: string | undefined;
}

// Which room a user is actually sitting in. `/api/users/join` writes
// `User.room`, so this is the authoritative check the WebSocket `join` uses.
async function getUserRoomId(userId: string) {
    const user = await prisma.contacts.findUnique({
        where: { id: userId },
        select: { roomId: true },
    });
    return user?.roomId ?? null;
}

async function getUserDetails(userId: string): Promise<userData> {
    const user = await prisma.user.findFirst({
        where: { id: userId },
        select: { username: true },
    });
    return user as userData ?? "Unknown";
}

// These three are pure string builders no DB call, so they must stay
// synchronous; callers use the return value directly.
// Personal room (1:1 with self)
function getPersonalRoomId(userId: string) {
    return `dm:${userId}`;
}

// Two-user DM
function getDirectRoomId(userIdA: string, userIdB: string) {
    const [first, second] = [userIdA, userIdB].sort();
    return `dm:${first}:${second}`;
}

// Group room
function getGroupRoomId(groupId: string) {
    return `group:${groupId}`;
}

// The other participant of a two-user DM room (`dm:<a>:<b>`), or null for a
// personal room / group. Used to enforce blocks on outgoing messages.
function getDirectRoomPeer(roomId: string, userId: string) {
    if (!roomId.startsWith('dm:')) return null;

    const [, first, second] = roomId.split(':');
    if (first === userId) return second ?? null;
    if (second === userId) return first ?? null;
    return null;
}

// A block is mutual for messaging: either direction silences the conversation.
async function hasBlockBetween(userIdA: string, userIdB: string) {
    const block = await prisma.block.findFirst({
        where: {
            OR: [
                { blockerId: userIdA, blockedId: userIdB },
                { blockerId: userIdB, blockedId: userIdA },
            ],
        },
        select: { id: true },
    });

    return Boolean(block);
}

// Users `blockerId` has blocked. Used to expose `blockedByMe` and to suppress
// the blocker's presence/updates from those users.
async function getBlockedByUser(blockerId: string) {
    const rows = await prisma.block.findMany({
        where: { blockerId },
        select: { blockedId: true },
    });
    return new Set(rows.map((row: { blockedId: string }) => row.blockedId));
}

// Users who have blocked `userId`. Their profile photo and presence must be
// hidden from `userId` without telling `userId` that a block happened.
async function getUsersBlocking(userId: string) {
    const rows = await prisma.block.findMany({
        where: { blockedId: userId },
        select: { blockerId: true },
    });
    return new Set(rows.map((row: { blockerId: string }) => row.blockerId));
}

// Seq at which this user last cleared the room. Messages/media at or below it
// are hidden for that user only.
async function getClearedUpToSeq(userId: string, roomId: string) {
    const cleared = await prisma.chatClear.findUnique({
        where: { userId_roomId: { userId, roomId } },
        select: { clearedUpToSeq: true },
    });

    return cleared?.clearedUpToSeq ?? 0;
}

async function hasContact(userId: string, contactId: string) {
    const contact = await prisma.contacts.findUnique({
        where: { userId_contactId: { userId, contactId } },
        select: { id: true },
    });
    return Boolean(contact);
}

/**
 * A user only belongs in a DM while they still have the other participant in
 * their own contact list. Deleting a chat removes that row for the caller
 * only, so this is what stops stale UI/API/WS calls from reaching the old
 * conversation. The personal room (`dm:<self>`) has no contact row.
 */
async function isUserInRoom(roomId: string, userId: string) {
    if (!roomId || !userId) return false;

    if (roomId.startsWith('dm:')) {
        const parts = roomId.split(':');
        if (parts.length === 2) return parts[1] === userId;
        if (parts.length !== 3) return false;

        const [, first, second] = parts;
        if (first !== userId && second !== userId) return false;
        const peerId = first === userId ? second : first;
        if (!peerId || peerId === userId) return false;
        return hasContact(userId, peerId);
    }

    // Group: the creator, a member row, or a plain room assignment.
    if (roomId.startsWith('grp_')) {
        if (await isGroupMember(roomId, userId)) return true;
    }

    return (await getUserRoomId(userId)) === roomId;
}

/**
 * Re-open a one-sided deleted DM for the recipient when the other participant
 * (who still has the contact) sends a message or media. Their ChatClear cursor
 * stays in place, so only content after the deletion is visible to them.
 *
 * Returns true only when a missing contact row was actually created.
 */
async function ensureContactForRecipient(userId: string, contactId: string, roomId: string) {
    if (!userId || !contactId || userId === contactId) return false;

    const existing = await prisma.contacts.findUnique({
        where: { userId_contactId: { userId, contactId } },
        select: { id: true },
    });
    if (existing) return false;

    const sender = await prisma.user.findUnique({
        where: { id: contactId },
        select: { username: true },
    });

    await prisma.contacts.upsert({
        where: { userId_contactId: { userId, contactId } },
        create: {
            userId,
            contactId,
            roomId,
            contactName: sender?.username ?? null,
        },
        update: {},
    });

    return true;
}

/**
 * Advance a user's read cursor in a room. Read state only moves forward: a
 * stale mark-read from another tab must not resurrect already-read messages.
 */
async function markRoomRead(roomId: string, userId: string, seq?: number) {
    const room = await prisma.room.findUnique({
        where: { id: roomId },
        select: { lastseq: true },
    });
    if (!room) return { lastReadSeq: 0, changed: false };

    const requested = typeof seq === 'number' && Number.isFinite(seq)
        ? Math.floor(seq)
        : room.lastseq;
    const target = Math.max(0, Math.min(requested, room.lastseq));

    const existing = await prisma.roomMember.findUnique({
        where: { roomId_userId: { roomId, userId } },
        select: { lastReadSeq: true },
    });

    if (!existing) {
        await prisma.roomMember.create({
            data: { roomId, userId, lastReadSeq: target },
        });
        return { lastReadSeq: target, changed: target > 0 };
    }

    if (target > existing.lastReadSeq) {
        await prisma.roomMember.update({
            where: { roomId_userId: { roomId, userId } },
            data: { lastReadSeq: target },
        });
        return { lastReadSeq: target, changed: true };
    }

    return { lastReadSeq: existing.lastReadSeq, changed: false };
}

// Atomic sequence counter, one row per room. Must run inside the caller's
// transaction so the row lock it takes covers the write that uses the seq.
async function getNextRoomSeq(tx: Prisma.TransactionClient, roomId: string) {
  const room = await tx.room.upsert({
    where: { id: roomId },
    create: { id: roomId, lastseq: 1 },
    update: { lastseq: { increment: 1 } },
    select: { lastseq: true },
  });
  return room.lastseq;
}   

// --- Messages ---

// The `Message` model has no recipient column: for a DM the roomId already
// encodes both participants, so a client-supplied toId must never be stored.
type Message = {
    id: string,
    roomId: string,
    fromId: string,
    text: string,
    timestamp: Date,
}

/**
 * @dev Allocate the room's next seq and write the row in ONE transaction.
 * Returns the stored row so the caller can broadcast the seq that was
 * actually written.
 */
async function insertMessage(msg: Message) {
    const { id, roomId, fromId, text, timestamp } = msg;

    return prisma.$transaction(async (tx) => {
        const seq = await getNextRoomSeq(tx, roomId);

        return tx.message.create({
            data: {
                id,
                roomId,
                fromId,
                text,
                seq,
                createdAt: timestamp,
            },
            select: { id: true, seq: true, createdAt: true },
        });
    });
}

// Same shape the MQTT `/receive` fan-out sends, so the client's history and
// live-message paths stay interchangeable. The field is `timestamp` (the
// client reads `msg.timestamp`), not `timeStamp`.
function toClientMessage(m: {
    id: string
    seq: number
    fromId: string
    text: string
    createdAt: Date
}) {
    return {
        id: m.id,
        seq: m.seq,
        from: m.fromId,
        text: m.text,
        timestamp: m.createdAt.getTime(),
    };
}

// ---- Handle history messages ------

async function getMessagesAfter(roomId: string, lastSeq = 0, afterSeq = 0) {
    const rows = await prisma.message.findMany({
        // `afterSeq` is the caller's clear-chat cursor: never resurface rows
        // the user has already cleared, even on reconnect/gap fill.
        where: { roomId, seq: { gt: Math.max(lastSeq, afterSeq) } },
        orderBy: { seq: 'asc' },
        take: 50,
        select: { id: true, fromId: true, text: true, seq: true, createdAt: true },
    });

    // Same shape the MQTT `/receive` fan-out sends, so the client's history
    // and live-message paths are interchangeable.
    return rows.map(toClientMessage);
}

// One page of older messages, newest-first in the DB query so a chat opens on
// the latest page and "load more" walks backwards by seq.
async function getMessagesBefore(roomId: string, beforeSeq?: number, limit = 50, afterSeq = 0) {
    const seqFilter: { gt?: number; lt?: number } = {};
    if (afterSeq > 0) seqFilter.gt = afterSeq;
    if (beforeSeq && beforeSeq > 0) seqFilter.lt = beforeSeq;

    const rows = await prisma.message.findMany({
        where: {
            roomId,
            ...(Object.keys(seqFilter).length > 0 ? { seq: seqFilter } : {}),
        },
        orderBy: { seq: 'desc' },
        // One extra row tells us whether there is another page without a count.
        take: limit + 1,
        select: { id: true, fromId: true, text: true, seq: true, createdAt: true },
    });

    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit).reverse(); // back to ascending for display

    return { messages: page.map(toClientMessage), hasMore };
}

// --- Group CRUD ---

async function createGroupRoom(creatorId: string, name = "") {
    const roomId = `grp_${uuidv4()}`;
    const now = new Date();

    // All three rows or none: a Room row without its GroupRoom would be a
    // room nobody can join or address.
    return prisma.$transaction(async (tx) => {
        await tx.room.create({ data: { id: roomId } });

        await tx.groupRoom.create({
            data: {
                id: roomId, // must match what we return, not the DB default
                roomId: roomId,
                name: name,
                createdBy: creatorId,
                createdAt: now,
            },
        });

        // Creator is always a member
        await tx.roomMember.create({
            data: {
                roomId: roomId,
                userId: creatorId,
                joinedAt: now,
            },
        });

        return roomId;
    });
}

async function addGroupMember(roomId: string, userId: string) {
    // Verify room exists and is a group
    const exist = await prisma.groupRoom.findUnique({
        where: { id: roomId },
    });

    if (!exist) throw new Error('Group not found');

    // Adding someone twice is a no-op, not a unique-constraint error.
    await prisma.roomMember.createMany({
        data: {
            roomId: roomId,
            userId: userId,
            joinedAt: new Date(),
        },
        skipDuplicates: true,
    });
}

async function removeGroupMember(roomId: string, userId: string) {
    // 1. Fetch the room to check the creator
    const room = await prisma.groupRoom.findUnique({
        where: { id: roomId },
        select: { createdBy: true },
    });

    if (!room) throw new Error('Group not found');

    // 2. Validate creator restriction
    if (room.createdBy === userId) {
        throw new Error('Creator cannot leave');
    }

    // 3. Delete the membership record
    await prisma.roomMember.deleteMany({
        where: {
            roomId: roomId,
            userId: userId,
        },
    });
}

async function getGroupMembers(roomId: string) {
    const rows = await prisma.roomMember.findMany({
        where: { roomId },
        select: { userId: true },
    });
    return rows.map((item: { userId: string }) => item.userId);
}

async function isGroupMember(roomId: string, userId: string) {
    const member = await prisma.roomMember.findFirst({
        where: { roomId, userId },
    });
    return !!member;
}

// Only the creator may add or remove group members.
async function isGroupCreator(roomId: string, userId: string) {
    const room = await prisma.groupRoom.findUnique({
        where: { id: roomId },
        select: { createdBy: true },
    });
    return room?.createdBy === userId;
}

const db = {
    getUserRoomId,
    getUserDetails,
    getPersonalRoomId,
    getDirectRoomId,
    getGroupRoomId,
    getDirectRoomPeer,
    hasBlockBetween,
    getBlockedByUser,
    getUsersBlocking,
    getClearedUpToSeq,
    isUserInRoom,
    ensureContactForRecipient,
    markRoomRead,
    getNextRoomSeq,
    insertMessage,
    getMessagesAfter,
    getMessagesBefore,
    createGroupRoom,
    addGroupMember,
    removeGroupMember,
    getGroupMembers,
    isGroupCreator,
}

export default db;
