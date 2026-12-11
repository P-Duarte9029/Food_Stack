-- CreateEnum
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'CashMovementKind') THEN
    CREATE TYPE "CashMovementKind" AS ENUM ('withdrawal', 'supply');
  END IF;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "cash_sessions" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openedById" TEXT,
    "openingCents" INTEGER NOT NULL,
    "openKey" TEXT,
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "cashSalesCents" INTEGER,
    "suppliesCents" INTEGER,
    "withdrawalsCents" INTEGER,
    "expectedCents" INTEGER,
    "countedCents" INTEGER,

    CONSTRAINT "cash_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "cash_movements" (
    "id" TEXT NOT NULL,
    "cashSessionId" TEXT NOT NULL,
    "kind" "CashMovementKind" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cash_movements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "cash_sessions_openKey_key" ON "cash_sessions"("openKey");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cash_sessions_restaurantId_openedAt_idx" ON "cash_sessions"("restaurantId", "openedAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "cash_movements_cashSessionId_idx" ON "cash_movements"("cashSessionId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cash_sessions_restaurantId_fkey') THEN
    ALTER TABLE "cash_sessions" ADD CONSTRAINT "cash_sessions_restaurantId_fkey"
      FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cash_movements_cashSessionId_fkey') THEN
    ALTER TABLE "cash_movements" ADD CONSTRAINT "cash_movements_cashSessionId_fkey"
      FOREIGN KEY ("cashSessionId") REFERENCES "cash_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
