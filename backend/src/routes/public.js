const router = require('express').Router();
const prisma = require('../lib/prisma');
const { getSettings } = require('../services/settings');

// Rotte pubbliche (senza login): il menù del locale per la landing page dei clienti.

const info = (s) => ({
  nomeLocale: s.nomeLocale,
  orarioApertura: s.orarioApertura,
  orarioChiusura: s.orarioChiusura,
  giornoChiusura: s.giornoChiusura,
  coperto: Number(s.coperto),
});

// GET /public/info: nome, orari e coperto del locale
router.get('/info', async (req, res) => {
  res.json({ locale: info(await getSettings()) });
});

// GET /public/menu: categorie con i loro piatti (gli esauriti restano visibili, segnati come tali)
router.get('/menu', async (req, res) => {
  const [settings, categories] = await Promise.all([
    getSettings(),
    prisma.category.findMany({
      orderBy: [{ ordine: 'asc' }, { nome: 'asc' }],
      include: {
        products: {
          orderBy: { id: 'asc' },
          select: { id: true, nome: true, descrizione: true, prezzo: true, immagine: true, disponibile: true, categoryId: true },
        },
      },
    }),
  ]);
  res.set('Cache-Control', 'public, max-age=20');
  res.json({
    locale: info(settings),
    categories: categories.filter((c) => c.products.length).map(({ id, nome, products }) => ({ id, nome, products })),
  });
});

module.exports = router;
