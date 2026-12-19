-- The Media thumbnail column was renamed in schema.prisma, but the rename was
-- never captured in a migration, so the database still had `fileCaption` while
-- every query asked for `thumbnail`. Nothing reads `fileCaption` any more (the
-- upload pipeline passes the thumbnail path straight into the insert), so this
-- is a straight rename with no data loss.
ALTER TABLE "Media" RENAME COLUMN "fileCaption" TO "thumbnail";
