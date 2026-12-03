-- AlterTable
ALTER TABLE "menu_items" ADD COLUMN IF NOT EXISTS "ingredientQuantities" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- AlterTable
ALTER TABLE "order_items" ADD COLUMN IF NOT EXISTS "ingredientQuantities" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
