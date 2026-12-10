const crypto = require('crypto');
const prisma = require('../lib/prisma');
const { startOfDay } = require('../lib/http');

// Codice del QR del tavolo: 5 caratteri facili da leggere (niente 0/O, 1/I/L)
const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function newCode(len = 5) {
  let out = '';
  for (const b of crypto.randomBytes(len)) out += ALFABETO[b % ALFABETO.length];
  return out;
}

/** Normalizza il codice scritto dal cliente (minuscole, spazi, trattini). */
const normalizeCode = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Assegna un codice ai tavoli che non ce l'hanno (database creati prima dei QR). */
async function ensureTableCodes(client = prisma) {
  const missing = await client.table.findMany({ where: { codice: null }, select: { id: true } });
  for (const t of missing) await setNewCode(t.id, client);
  return missing.length;
}

/** Nuovo codice per il tavolo (ritenta se per caso esiste già). */
async function setNewCode(tableId, client = prisma) {
  for (let i = 0; i < 5; i++) {
    try {
      return await client.table.update({ where: { id: tableId }, data: { codice: newCode() } });
    } catch (e) {
      if (e?.code !== 'P2002') throw e;
    }
  }
  throw new Error('Impossibile generare un codice unico per il tavolo');
}

/**
 * Le prenotazioni valgono per la sera in cui sono state fatte: quelle dei giorni passati
 * (o senza giorno, create prima di questa versione) vengono tolte.
 */
function clearStaleReservations(client = prisma) {
  return client.table.updateMany({
    where: { riservatoAlle: { not: null }, OR: [{ riservatoIl: null }, { riservatoIl: { lt: startOfDay() } }] },
    data: { riservatoAlle: null, riservatoNome: '', riservatoIl: null },
  });
}

module.exports = { newCode, normalizeCode, ensureTableCodes, setNewCode, clearStaleReservations };
