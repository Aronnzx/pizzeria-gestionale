-- AlterTable
ALTER TABLE "tables" ADD COLUMN     "riservatoAlle" TEXT,
ADD COLUMN     "riservatoNome" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "zona" TEXT NOT NULL DEFAULT 'Sala principale';

-- CreateTable
CREATE TABLE "stock_items" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "categoria" TEXT NOT NULL DEFAULT 'Altro',
    "unita" TEXT NOT NULL DEFAULT 'kg',
    "quantita" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "sogliaMinima" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "aggiornatoIl" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stock_items_nome_key" ON "stock_items"("nome");

