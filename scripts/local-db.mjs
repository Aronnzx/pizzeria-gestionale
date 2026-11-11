/**
 * PostgreSQL "portatile" per chi non può installare programmi sul PC (niente sudo, niente Docker).
 * Scarica PostgreSQL tramite npm, tiene i dati nella cartella .pgdata del progetto,
 * crea i database e, all'avvio, applica le migrazioni e carica i dati demo se il database è vuoto.
 *
 *   npm run db:local     solo il database (lascia il terminale aperto)
 *   npm run dev:local    database + backend + frontend insieme
 */
import EmbeddedPostgres from 'embedded-postgres';
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.join(root, '.pgdata');
const port = Number(process.env.PGPORT) || 5432;

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'pizzeria',
  password: 'pizzeria',
  port,
  persistent: true,
  onLog: () => {},
  onError: (e) => console.error('[db]', String(e).trim()),
});

/** C'è già un PostgreSQL in ascolto (Docker, di sistema o un altro terminale)? */
function portInUse(p) {
  return new Promise((resolve) => {
    const sock = net.connect({ port: p, host: '127.0.0.1' });
    sock.once('connect', () => { sock.destroy(); resolve(true); });
    sock.once('error', () => resolve(false));
    sock.setTimeout(1500, () => { sock.destroy(); resolve(false); });
  });
}

function prepare() {
  if (!existsSync(path.join(root, 'backend', 'node_modules'))) {
    console.log('[db] Dipendenze del backend mancanti: esegui "npm run setup".');
    return;
  }
  const backend = path.join(root, 'backend');
  execSync('npx prisma migrate deploy', { cwd: backend, stdio: 'inherit' });
  execSync('node prisma/seed.js', { cwd: backend, stdio: 'inherit' });
  console.log('[db] Database aggiornato. Lascia aperto questo terminale mentre usi l\'app (Ctrl+C per fermare).');
}

let external = false;
async function main() {
  if (await portInUse(port)) {
    external = true;
    console.log(`[db] C'è già un PostgreSQL attivo sulla porta ${port}: uso quello.`);
    prepare();
    return;
  }
  if (!existsSync(path.join(dataDir, 'PG_VERSION'))) {
    console.log('[db] Prima volta: preparo il database nella cartella .pgdata …');
    await pg.initialise();
  }
  try {
    await pg.start();
  } catch (e) {
    console.error(`\n[db] Non riesco ad avviare PostgreSQL sulla porta ${port}.`);
    console.error('[db] Forse è già avviato in un altro terminale: chiudilo con Ctrl+C e riprova.\n');
    throw e;
  }
  for (const name of ['pizzeria', 'pizzeria_test']) {
    try {
      await pg.createDatabase(name);
    } catch {
      /* esiste già */
    }
  }
  console.log(`[db] PostgreSQL pronto su localhost:${port}`);
  prepare();
}

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  if (!external) {
    console.log('\n[db] Arresto PostgreSQL …');
    await pg.stop().catch(() => {});
  }
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

main()
  .then(() => setInterval(() => {}, 1 << 30)) // resta acceso
  .catch(async (e) => {
    console.error('[db]', e?.message || e);
    if (!external) await pg.stop().catch(() => {});
    process.exit(1);
  });
