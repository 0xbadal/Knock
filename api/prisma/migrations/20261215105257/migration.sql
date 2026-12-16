/*
  Warnings:

  - A unique constraint covering the columns `[roomId,seq]` on the table `Media` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "Media_roomId_idx";

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "seq" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "Media_roomId_seq_key" ON "Media"("roomId", "seq");
