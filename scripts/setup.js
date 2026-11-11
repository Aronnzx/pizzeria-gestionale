/**
 * Prima installazione in locale:
 *   1. crea i file .env dagli esempi (se mancano)
 *   2. installa le dipendenze di backend e frontend
 *   3. applica le migrazioni al database e carica i dati demo
 * Prima avvia PostgreSQL: `npm run db:up` (Docker) oppure un PostgreSQL già installato.
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const run = (cmd, cwd = root, env = {}) => {
  console.log(`\n> ${cmd}${cwd !== root ? `   (in ${path.relative(root, cwd)})` : ''}`);
  execSync(cmd, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
};

function copyIfMissing(from, to) {
  const src = path.join(root, from);
  const dst = path.join(root, to);
  if (!fs.existsSync(dst)) {
    let text = fs.readFileSync(src, 'utf8');
    if (to.endsWith('backend/.env')) {
      const secret = require('crypto').randomBytes(32).toString('hex');
      text = text.replace(/JWT_SECRET=.*/, `JWT_SECRET="${secret}"`);
    }
    fs.writeFileSync(dst, text);
    console.log(`Creato ${to}`);
  }
}

copyIfMissing('backend/.env.example', 'backend/.env');
copyIfMissing('frontend/.env.example', 'frontend/.env.local');

run('npm install');
run('npm install', path.join(root, 'backend'));
run('npm install', path.join(root, 'frontend'));
try {
  run('npx prisma migrate deploy', path.join(root, 'backend'));
} catch {
  console.error('\nNon riesco a collegarmi al database.');
  console.error('- Con Docker: "npm run db:up", poi rilancia "npm run setup".');
  console.error('- Senza Docker e senza permessi di amministratore: avvia tutto con "npm run dev:local" (database incluso).');
  process.exit(1);
}
run('node prisma/seed.js', path.join(root, 'backend'));
console.log('\nFatto. Avvia l\'app con:  npm run dev   e apri http://localhost:3000');
