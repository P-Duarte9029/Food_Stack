-- CreateEnum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ExpenseCategory') THEN
    CREATE TYPE "ExpenseCategory" AS ENUM ('supplies', 'payroll', 'rent_utilities', 'marketing', 'other');
  END IF;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "expenses" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" "ExpenseCategory" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "dueDate" DATE NOT NULL,
    "paidAt" TIMESTAMP(3),
    "recurring" BOOLEAN NOT NULL DEFAULT false,
    "recurrenceSourceId" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "expenses_recurrenceSourceId_key" ON "expenses"("recurrenceSourceId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "expenses_restaurantId_dueDate_idx" ON "expenses"("restaurantId", "dueDate");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "expenses_restaurantId_paidAt_idx" ON "expenses"("restaurantId", "paidAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "expenses_createdById_idx" ON "expenses"("createdById");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expenses_restaurantId_fkey') THEN
    ALTER TABLE "expenses" ADD CONSTRAINT "expenses_restaurantId_fkey"
      FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'expenses_createdById_fkey') THEN
    ALTER TABLE "expenses" ADD CONSTRAINT "expenses_createdById_fkey"
      FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
