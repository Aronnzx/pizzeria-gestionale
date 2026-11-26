-- CreateEnum
CREATE TYPE "TipoEvento" AS ENUM ('TRAGUARDO', 'ABITUDINE');

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "customerId" INTEGER;

-- AlterTable
ALTER TABLE "settings" ADD COLUMN     "animazioni" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "clientiDemo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "scontrinoImmagine" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "scontrinoTemplate" TEXT NOT NULL DEFAULT 'il-solito',
ADD COLUMN     "scontrinoTesti" JSONB NOT NULL DEFAULT '{}';

-- CreateTable
CREATE TABLE "customers" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "telefono" TEXT NOT NULL DEFAULT '',
    "note" TEXT NOT NULL DEFAULT '',
    "avatar" TEXT,
    "consenso" BOOLEAN NOT NULL DEFAULT false,
    "creatoIl" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_events" (
    "id" SERIAL NOT NULL,
    "customerId" INTEGER NOT NULL,
    "tipo" "TipoEvento" NOT NULL,
    "chiave" TEXT NOT NULL,
    "titolo" TEXT NOT NULL,
    "creatoIl" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vistoIl" TIMESTAMP(3),

    CONSTRAINT "customer_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "customers_nome_idx" ON "customers"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "customer_events_customerId_tipo_chiave_key" ON "customer_events"("customerId", "tipo", "chiave");

-- CreateIndex
CREATE INDEX "orders_customerId_idx" ON "orders"("customerId");

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_events" ADD CONSTRAINT "customer_events_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

