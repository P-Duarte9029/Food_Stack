-- AlterTable: módulo Performance desligado por padrão (restaurantes antigos nascem desligados).
ALTER TABLE "restaurants" ADD COLUMN IF NOT EXISTS "performanceEnabled" BOOLEAN NOT NULL DEFAULT false;
