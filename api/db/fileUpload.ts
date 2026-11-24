import { prisma } from "../lib/prisma"

export function uploadFileInDatabase(
    fromUserId: string, toUserId: string, roomId: string, fileName: string, 
    filePath: string, fileSize: number, fileType: string
) {
    return prisma.media.create({
        data: {
            fromId: fromUserId,
            contactId: toUserId,
            roomId: roomId,
            fileName: fileName,
            fileSize: fileSize,
            fileType: fileType,
            filePath: filePath,
        }
    });
}
