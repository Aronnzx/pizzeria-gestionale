/**
 * Prima dei test: azzera il database di test, applica le migrazioni e carica i dati demo.
 * Richiede DATABASE_URL_TEST nel file .env (database separato da quello di lavoro).
 */
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

module.exports = async () => {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error('Imposta DATABASE_URL_TEST nel file .env (un database solo per i test)');
  if (url === process.env.DATABASE_URL) throw new Error('DATABASE_URL_TEST deve essere diverso da DATABASE_URL');

  const client = new Client({ connectionString: url });
  await client.connect();
  await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  const dir = path.join(__dirname, '..', 'prisma', 'migrations');
  for (const m of fs.readdirSync(dir).filter((d) => fs.statSync(path.join(dir, d)).isDirectory()).sort()) {
    await client.query(fs.readFileSync(path.join(dir, m, 'migration.sql'), 'utf8'));
  }
  await client.end();

  process.env.DATABASE_URL = url;
  const prisma = require('../src/lib/prisma');
  const { seed } = require('../prisma/seed');
  await seed(prisma, { reset: true, quiet: true });
  await prisma.$disconnect();
};
