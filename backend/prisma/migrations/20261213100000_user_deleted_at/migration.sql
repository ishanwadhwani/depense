-- Account deletion: the row is anonymised and marked, never hard-deleted
ALTER TABLE "public"."User" ADD COLUMN "deletedAt" TIMESTAMP(3);
