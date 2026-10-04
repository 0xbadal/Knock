/*
  Warnings:

  - A unique constraint covering the columns `[room]` on the table `User` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `avatar` to the `User` table without a default value. This is not possible if the table is not empty.
  - Added the required column `room` to the `User` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatar" TEXT NOT NULL,
ADD COLUMN     "messages" TEXT[],
ADD COLUMN     "room" TEXT NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_room_key" ON "User"("room");
