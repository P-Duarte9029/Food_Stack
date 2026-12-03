-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "priceCents" INTEGER;
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "sizePrices" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "unitPriceCents" INTEGER;
