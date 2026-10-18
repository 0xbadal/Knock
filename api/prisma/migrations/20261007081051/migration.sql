/*
  Warnings:

  - A unique constraint covering the columns `[roomId]` on the table `GroupMembers` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[userId]` on the table `GroupMembers` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[roomId]` on the table `Message` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[fromId]` on the table `Message` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[userId]` on the table `User` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `JoinedAt` to the `GroupMembers` table without a default value. This is not possible if the table is not empty.
  - Added the required column `roomId` to the `GroupMembers` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "GroupMembers" ADD COLUMN     "JoinedAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "roomId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "User" ALTER COLUMN "userId" DROP DEFAULT;

-- CreateTable
CREATE TABLE "GroupRooms" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GroupRooms_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GroupMembers_roomId_key" ON "GroupMembers"("roomId");

-- CreateIndex
CREATE UNIQUE INDEX "GroupMembers_userId_key" ON "GroupMembers"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Message_roomId_key" ON "Message"("roomId");

-- CreateIndex
CREATE UNIQUE INDEX "Message_fromId_key" ON "Message"("fromId");

-- CreateIndex
CREATE UNIQUE INDEX "User_userId_key" ON "User"("userId");
