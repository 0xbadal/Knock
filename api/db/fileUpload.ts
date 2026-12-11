import { v4 as uuidv4 } from 'uuid';
import { prisma } from "../lib/prisma"

/**
 * Persist one uploaded file.
 *
 * `filePath` is the main file and `fileCaption` holds the generated thumbnail
 * path (see `controller/file-upload/*`). The column is called `fileCaption` in
 * the migration history, so we keep that name here and only alias it at the
 * API boundary.
 */
export async function uploadFileInDatabase(
    fromUserId: string, toUserId: string, roomId: string, fileName: string,
    filePath: string, fileSize: number, thumbPath: string, fileType: string
) {
    return prisma.media.create({
        data: {
            id: uuidv4(),
            roomId: roomId,
            fromId: fromUserId,
            contactId: toUserId,
            fileName: fileName,
            fileSize: fileSize,
            fileCaption: thumbPath,
            fileType: fileType,
            filePath: filePath,
        }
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
            fileCaption: true,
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
            fileCaption: true,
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
