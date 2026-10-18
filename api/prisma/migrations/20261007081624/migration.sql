-- DropIndex
DROP INDEX "Invites_token_key";

-- DropIndex
DROP INDEX "User_name_key";

-- AlterTable
ALTER TABLE "Invites" ALTER COLUMN "token" DROP DEFAULT,
ALTER COLUMN "roomId" DROP DEFAULT;
