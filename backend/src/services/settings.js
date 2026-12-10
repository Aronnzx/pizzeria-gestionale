const prisma = require('../lib/prisma');

/**
 * Riga unica delle impostazioni: la crea se manca.
 * Prima una semplice lettura (il caso normale), l'upsert solo la prima volta.
 */
async function getSettings(client = prisma) {
  const s = await client.settings.findUnique({ where: { id: 1 } });
  if (s) return s;
  return client.settings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, nomeLocale: 'La mia pizzeria' },
  });
}

module.exports = { getSettings };
