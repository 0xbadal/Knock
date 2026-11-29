import { v4 as uuidv4 } from 'uuid';
import { prisma } from "../lib/prisma"

export function uploadFileInDatabase(
    fromUserId: string, toUserId: string, roomId: string, fileName: string,
    filePath: string, fileSize: number, fileText: string, fileType: string
) {
    return prisma.media.create({
        data: {
            id: uuidv4(),
            roomId: roomId,
            fromId: fromUserId,
            contactId: toUserId,
            fileName: fileName,
            fileSize: fileSize,
            fileCaption: fileText,
            fileType: fileType,
            filePath: filePath,
        }
    });
}

export function getMediaFileFromDatabase(mediaId: string, userId: string) {
    return prisma.media.findUnique({
        where: { id: mediaId, fromId: userId },
        select: {
            roomId: true,
            fromId: true,
            contactId: true,
            fileName: true,
            fileType: true,
            filePath: true,
            fileSize: true,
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
