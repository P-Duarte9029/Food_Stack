-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "ingredients" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "ingredients" TEXT[] DEFAULT ARRAY[]::TEXT[];
