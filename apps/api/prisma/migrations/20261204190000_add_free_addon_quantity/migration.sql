-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "freeAddonQuantity" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "freeAddonQuantity" INTEGER NOT NULL DEFAULT 0;
