const prisma = require('../lib/prisma');

/** Riga unica delle impostazioni: la crea se manca. */
function getSettings(client = prisma) {
  return client.settings.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, nomeLocale: 'La mia pizzeria' },
  });
}

module.exports = { getSettings };
