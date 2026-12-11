-- AlterTable: módulo Financeiro desligado por padrão; restaurantes existentes assumem o padrão, sem backfill.
ALTER TABLE "restaurants" ADD COLUMN IF NOT EXISTS "financeEnabled" BOOLEAN NOT NULL DEFAULT false;
