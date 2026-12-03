-- AlterTable
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "advancedById" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "orders_advancedById_idx" ON "orders"("advancedById");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_advancedById_fkey'
  ) THEN
    ALTER TABLE "orders" ADD CONSTRAINT "orders_advancedById_fkey"
      FOREIGN KEY ("advancedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
