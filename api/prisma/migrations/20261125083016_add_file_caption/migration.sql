/*
  Warnings:

  - Added the required column `fileCaption` to the `Media` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "Contacts_roomId_key";

-- AlterTable
ALTER TABLE "Media" ADD COLUMN     "fileCaption" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "Contacts_roomId_idx" ON "Contacts"("roomId");
