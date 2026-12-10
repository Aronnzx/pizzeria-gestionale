-- Ruoli separati: titolare, cassa, sala, pizzeria, cucina e cliente.
-- I vecchi account "STAFF" diventano SALA, PIZZERIA o CUCINA in base al reparto (BAR resta in sala).
CREATE TYPE "Ruolo_new" AS ENUM ('OWNER', 'CASSA', 'SALA', 'PIZZERIA', 'CUCINA', 'CLIENTE');
ALTER TABLE "users" ALTER COLUMN "ruolo" DROP DEFAULT;
ALTER TABLE "users" ALTER COLUMN "ruolo" TYPE "Ruolo_new" USING (
  CASE
    WHEN "ruolo"::text = 'OWNER' THEN 'OWNER'
    WHEN "reparto"::text = 'FORNO' THEN 'PIZZERIA'
    WHEN "reparto"::text = 'CUCINA' THEN 'CUCINA'
    ELSE 'SALA'
  END
)::"Ruolo_new";
ALTER TYPE "Ruolo" RENAME TO "Ruolo_old";
ALTER TYPE "Ruolo_new" RENAME TO "Ruolo";
DROP TYPE "Ruolo_old";
ALTER TABLE "users" ALTER COLUMN "ruolo" SET DEFAULT 'SALA';

-- AlterTable: codice del QR del tavolo e giorno della prenotazione
-- (le prenotazioni senza giorno sono quelle vecchie: scadono al primo controllo)
ALTER TABLE "tables" ADD COLUMN     "codice" TEXT,
ADD COLUMN     "riservatoIl" TIMESTAMP(3);

-- AlterTable: piatti inviati dal cliente
ALTER TABLE "order_items" ADD COLUMN     "daCliente" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: versione dei dati demo
ALTER TABLE "settings" ADD COLUMN     "demoVersione" INTEGER NOT NULL DEFAULT 0;

-- AlterTable: account cliente collegato al profilo Pizza Personality
ALTER TABLE "customers" ADD COLUMN     "userId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "tables_codice_key" ON "tables"("codice");

-- CreateIndex
CREATE UNIQUE INDEX "customers_userId_key" ON "customers"("userId");

-- AddForeignKey
ALTER TABLE "customers" ADD CONSTRAINT "customers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
