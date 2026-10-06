/*
  Warnings:

  - You are about to drop the column `room` on the `Message` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Message" DROP COLUMN "room";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "room" TEXT NOT NULL DEFAULT '';
