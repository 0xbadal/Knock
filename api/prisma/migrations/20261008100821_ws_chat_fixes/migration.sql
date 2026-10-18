/*
  Warnings:

  - The `lastseq` column on the `Rooms` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - A unique constraint covering the columns `[roomId,userId]` on the table `GroupMembers` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "GroupMembers" DROP CONSTRAINT "GroupMembers_userId_fkey";

-- DropIndex
DROP INDEX "GroupMembers_roomId_key";

-- DropIndex
DROP INDEX "GroupMembers_userId_key";

-- DropIndex
DROP INDEX "Message_fromId_key";

-- DropIndex
DROP INDEX "Message_roomId_key";

-- AlterTable
ALTER TABLE "GroupMembers" ALTER COLUMN "JoinedAt" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Rooms" DROP COLUMN "lastseq",
ADD COLUMN     "lastseq" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "room" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "GroupMembers_roomId_userId_key" ON "GroupMembers"("roomId", "userId");

-- AddForeignKey
ALTER TABLE "GroupMembers" ADD CONSTRAINT "GroupMembers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
