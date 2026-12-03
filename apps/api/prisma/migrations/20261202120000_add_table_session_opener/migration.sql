-- AlterTable
ALTER TABLE "table_sessions" ADD COLUMN IF NOT EXISTS "openedById" TEXT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "table_sessions_openedById_idx" ON "table_sessions"("openedById");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'table_sessions_openedById_fkey'
  ) THEN
    ALTER TABLE "table_sessions" ADD CONSTRAINT "table_sessions_openedById_fkey"
      FOREIGN KEY ("openedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
