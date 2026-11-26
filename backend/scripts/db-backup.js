/**
 * Backup e ripristino dei dati del gestionale in un file JSON (non serve pg_dump).
 *
 *   npm run backup:db                       salva in backup/dati-AAAA-MM-GG_HH-MM.json
 *   npm run restore:db -- backup/dati-....json --conferma   CANCELLA i dati attuali e ripristina il file
 *
 * Il database usato è quello di DATABASE_URL (backend/.env). Per il database online di Render
 * usa l'"External Database URL":  DATABASE_URL="postgresql://..." npm run backup:db
 * Attenzione: il file contiene anche gli hash delle password, tienilo privato.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const prisma = require('../src/lib/prisma');

// ordine di creazione (rispetta le relazioni); per cancellare si usa l'ordine inverso
const MODELS = [
  ['settings', 'settings'],
  ['user', 'users'],
  ['category', 'categories'],
  ['product', 'products'],
  ['table', 'tables'],
  ['customer', 'customers'],
  ['order', 'orders'],
  ['orderItem', 'order_items'],
  ['shift', 'shifts'],
  ['notification', 'notifications'],
  ['stockItem', 'stock_items'],
  ['customerEvent', 'customer_events'],
];

const pad = (n) => String(n).padStart(2, '0');
const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
// i percorsi scritti dall'utente valgono rispetto alla cartella da cui ha lanciato npm
const fromUser = (f) => (f ? path.resolve(process.env.INIT_CWD || process.cwd(), f) : f);

async function backup(file) {
  const out = file || path.join(__dirname, '..', '..', 'backup', `dati-${stamp()}.json`);
  const data = { app: 'pizzeria-gestionale', versione: 1, creatoIl: new Date().toISOString(), tabelle: {} };
  for (const [model] of MODELS) data.tabelle[model] = await prisma[model].findMany({ orderBy: { id: 'asc' } });
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(data, null, 1));
  const righe = Object.entries(data.tabelle).map(([k, v]) => `${k}: ${v.length}`).join(', ');
  console.log(`Backup salvato in ${out}\n${righe}`);
}

async function restore(file, confirmed) {
  if (!file || !fs.existsSync(file)) throw new Error('Indica il file di backup da ripristinare, es. npm run restore:db -- backup/dati-....json --conferma');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (data.app !== 'pizzeria-gestionale') throw new Error('Il file non è un backup del gestionale pizzeria');
  if (!confirmed) {
    console.log('Il ripristino CANCELLA tutti i dati attuali del database e li sostituisce con quelli del file.');
    console.log('Se sei sicuro, rilancia aggiungendo --conferma');
    return;
  }
  await prisma.$transaction(async (tx) => {
    for (const [model] of [...MODELS].reverse()) await tx[model].deleteMany();
    for (const [model] of MODELS) {
      const rows = data.tabelle[model] || [];
      if (rows.length) await tx[model].createMany({ data: rows });
    }
    // i prossimi id ripartono dopo quelli ripristinati
    for (const [model, table] of MODELS) {
      if (model === 'settings') continue;
      await tx.$executeRawUnsafe(
        `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX(id) FROM "${table}"), 0) + 1, false)`,
      );
    }
  }, { timeout: 120000 });
  console.log(`Ripristino completato da ${file} (backup del ${data.creatoIl}).`);
}

const [cmd, file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const confirmed = process.argv.includes('--conferma');
(cmd === 'restore' ? restore(fromUser(file), confirmed) : backup(cmd === 'backup' ? fromUser(file) : undefined))
  .catch((e) => {
    console.error('Errore:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
