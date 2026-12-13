-- 1) Token invalidation: bumped on password change
ALTER TABLE "public"."User" ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0;

-- 2) Money: rupees (DOUBLE PRECISION) -> whole paise (INTEGER), data preserved
ALTER TABLE "public"."Expense" ADD COLUMN "amountPaise" INTEGER;
UPDATE "public"."Expense" SET "amountPaise" = ROUND("amount"::numeric * 100)::INTEGER;
ALTER TABLE "public"."Expense" ALTER COLUMN "amountPaise" SET NOT NULL;
ALTER TABLE "public"."Expense" DROP COLUMN "amount";

ALTER TABLE "public"."ExpenseShare" ADD COLUMN "amountPaise" INTEGER;
UPDATE "public"."ExpenseShare" SET "amountPaise" = ROUND("amount"::numeric * 100)::INTEGER;
ALTER TABLE "public"."ExpenseShare" ALTER COLUMN "amountPaise" SET NOT NULL;
ALTER TABLE "public"."ExpenseShare" DROP COLUMN "amount";

-- 3) Who created each record (needed for the daily limit); NULL for old rows
ALTER TABLE "public"."Expense" ADD COLUMN "createdById" TEXT;
ALTER TABLE "public"."Expense" ADD CONSTRAINT "Expense_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "public"."User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Expense_createdById_createdAt_idx" ON "public"."Expense"("createdById", "createdAt");
