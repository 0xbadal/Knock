import { v4 as uuidv4 } from 'uuid';
import { prisma } from "../lib/prisma"
import db from '../controller/utils/rooms';

/**
 * Persist one uploaded file.
 */
export async function uploadFileInDatabase(
    fromUserId: string, toUserId: string, roomId: string, fileName: string,
    filePath: string, fileSize: number, thumbPath: string, fileType: string
) {
    await prisma.$transaction(async (tx)=>{
    const seq = await db.getNextRoomSeq(tx, roomId);
        return prisma.media.create({
            data: {
                id: uuidv4(),
                roomId: roomId,
                fromId: fromUserId,
                contactId: toUserId,
                fileName: fileName,
                fileSize: fileSize,
                thumbnail: thumbPath,
                seq: seq,
                fileType: fileType,
                filePath: filePath,
            },
            select: {
                id: true,
                fileName: true,
                fileType: true,
                filePath: true,
                thumbnail: true,
                fileSize: true,
                seq: true,
                createdAt: true,
            },
        });
    });
}

/**
 * A single media row, only if the requester is either the sender or the
 * recipient. This is what the "click to open" endpoint uses.
 */
export function getMediaFileFromDatabase(mediaId: string, userId: string) {
    return prisma.media.findFirst({
        where: {
            id: mediaId,
            OR: [{ fromId: userId }, { contactId: userId }],
        },
        select: {
            id: true,
            roomId: true,
            fromId: true,
            contactId: true,
            fileName: true,
            fileType: true,
            filePath: true,
            thumbnail: true,
            fileSize: true,
            createdAt: true,
        }
    });
}

/**
 * Every media row exchanged between the two users, newest first.
 *
 * The query matches both directions: a message can be sent by either user, so
 * filtering only on `fromId` would hide half of the conversation.
 */
export function getMediaMetadataFromDatabase(userId: string, contactId: string) {
    return prisma.media.findMany({
        where: {
            OR: [
                { fromId: userId, contactId },
                { fromId: contactId, contactId: userId },
            ],
        },
        orderBy: { createdAt: 'desc' },
        select: {
            id: true,
            roomId: true,
            fileName: true,
            fileType: true,
            filePath: true,
            thumbnail: true,
            fileSize: true,
            createdAt: true,
        }
    });
}

export async function getUserRoomId(userId: string) {
    return prisma.roomMember.findUnique({
        where: { id: userId },
        select: {
            roomId: true,
        },
    });
}
