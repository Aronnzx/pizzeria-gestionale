-- CreateEnum
CREATE TYPE "Ruolo" AS ENUM ('OWNER', 'STAFF');

-- CreateEnum
CREATE TYPE "Reparto" AS ENUM ('FORNO', 'CUCINA', 'BAR', 'SALA');

-- CreateEnum
CREATE TYPE "StatoTavolo" AS ENUM ('LIBERO', 'OCCUPATO', 'CONTO');

-- CreateEnum
CREATE TYPE "StatoOrdine" AS ENUM ('APERTO', 'CHIUSO');

-- CreateEnum
CREATE TYPE "StatoPiatto" AS ENUM ('INVIATO', 'IN_PREPARAZIONE', 'PRONTO', 'SERVITO', 'ANNULLATO');

-- CreateEnum
CREATE TYPE "Pagamento" AS ENUM ('CONTANTI', 'CARTA');

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "ruolo" "Ruolo" NOT NULL DEFAULT 'STAFF',
    "mansione" TEXT NOT NULL DEFAULT '',
    "reparto" "Reparto" NOT NULL DEFAULT 'SALA',
    "attivo" BOOLEAN NOT NULL DEFAULT true,
    "creatoIl" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "ordine" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "nome" TEXT NOT NULL,
    "descrizione" TEXT NOT NULL DEFAULT '',
    "prezzo" DECIMAL(8,2) NOT NULL,
    "disponibile" BOOLEAN NOT NULL DEFAULT true,
    "immagine" TEXT NOT NULL DEFAULT '',
    "reparto" "Reparto" NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "creatoIl" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tables" (
    "id" SERIAL NOT NULL,
    "numero" INTEGER NOT NULL,
    "posti" INTEGER NOT NULL DEFAULT 4,
    "stato" "StatoTavolo" NOT NULL DEFAULT 'LIBERO',

    CONSTRAINT "tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" SERIAL NOT NULL,
    "tableId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "stato" "StatoOrdine" NOT NULL DEFAULT 'APERTO',
    "coperti" INTEGER NOT NULL,
    "totale" DECIMAL(10,2),
    "pagamento" "Pagamento",
    "apertoIl" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "chiusoIl" TIMESTAMP(3),

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_items" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "quantita" INTEGER NOT NULL,
    "prezzoUnitario" DECIMAL(8,2) NOT NULL,
    "note" TEXT NOT NULL DEFAULT '',
    "stato" "StatoPiatto" NOT NULL DEFAULT 'INVIATO',
    "reparto" "Reparto" NOT NULL,
    "inviatoIl" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aggiornatoIl" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shifts" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "inizio" TIMESTAMP(3) NOT NULL,
    "fine" TIMESTAMP(3) NOT NULL,
    "ruolo" "Reparto" NOT NULL,

    CONSTRAINT "shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER,
    "reparto" "Reparto",
    "messaggio" TEXT NOT NULL,
    "letta" BOOLEAN NOT NULL DEFAULT false,
    "creataIl" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "nomeLocale" TEXT NOT NULL,
    "orarioApertura" TEXT NOT NULL DEFAULT '18:30',
    "orarioChiusura" TEXT NOT NULL DEFAULT '23:30',
    "giornoChiusura" INTEGER NOT NULL DEFAULT 0,
    "coperto" DECIMAL(6,2) NOT NULL DEFAULT 2,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "categories_nome_key" ON "categories"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "tables_numero_key" ON "tables"("numero");

-- CreateIndex
CREATE INDEX "orders_tableId_stato_idx" ON "orders"("tableId", "stato");

-- CreateIndex
CREATE INDEX "orders_stato_chiusoIl_idx" ON "orders"("stato", "chiusoIl");

-- CreateIndex
CREATE INDEX "order_items_stato_reparto_idx" ON "order_items"("stato", "reparto");

-- CreateIndex
CREATE INDEX "shifts_userId_inizio_idx" ON "shifts"("userId", "inizio");

-- CreateIndex
CREATE INDEX "notifications_reparto_letta_idx" ON "notifications"("reparto", "letta");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "tables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

