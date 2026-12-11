-- AlterTable: taxa congelada no pagamento (nulo nos pagamentos antigos).
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "feeBps" INTEGER;

-- CreateTable
CREATE TABLE IF NOT EXISTS "payment_fee_rates" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "rateBps" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_fee_rates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "payment_fee_rates_restaurantId_method_key" ON "payment_fee_rates"("restaurantId", "method");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'payment_fee_rates_restaurantId_fkey') THEN
    ALTER TABLE "payment_fee_rates" ADD CONSTRAINT "payment_fee_rates_restaurantId_fkey"
      FOREIGN KEY ("restaurantId") REFERENCES "restaurants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
