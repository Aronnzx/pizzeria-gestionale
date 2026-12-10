const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, HttpError } = require('../lib/http');
const { auth, requireRole, RUOLI, cookieOptions, COOKIE_NAME } = require('../middleware/auth');
const { getSettings } = require('../services/settings');

router.use(auth, requireRole(...RUOLI.PERSONALE));

// template dello Studio Scontrini (testi e immagini sono nel frontend)
const TEMPLATE = ['il-solito', 'missione-pizza', 'pizza-royal', 'duello-forno', 'pizzeria-cinema', 'minimal', 'custom'];

const ora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'formato HH:MM');

// GET /settings (personale: coperto e nome del locale; i clienti usano /public/info)
router.get('/', async (req, res) => res.json({ settings: await getSettings() }));

// PUT /settings (titolare): orari e configurazione
router.put(
  '/',
  requireRole('OWNER'),
  validate(
    z.object({
      nomeLocale: z.string().trim().min(2).max(60).optional(),
      orarioApertura: ora.optional(),
      orarioChiusura: ora.optional(),
      giornoChiusura: z.number().int().min(-1).max(6).optional(),
      coperto: z.coerce.number().min(0).max(50).optional(),
      // Pizza Personality
      animazioni: z.boolean().optional(),
      scontrinoTemplate: z.enum(TEMPLATE).optional(),
      scontrinoImmagine: z.boolean().optional(),
      scontrinoTesti: z
        .record(
          z.enum(TEMPLATE),
          z.object({ titolo: z.string().trim().max(40).optional(), messaggio: z.string().trim().max(240).optional() }),
        )
        .optional(),
    }),
  ),
  async (req, res) => {
    await getSettings();
    const settings = await prisma.settings.update({ where: { id: 1 }, data: req.body });
    res.json({ settings });
  },
);

// POST /settings/demo-reset (titolare): cancella tutto e ricarica i dati demo con orari di adesso.
// Solo dove i dati demo sono attivi (SEED_DEMO=1 o fuori produzione). Dopo il reset tutti devono rientrare.
let resetting = false;
router.post('/demo-reset', requireRole('OWNER'), async (req, res) => {
  if (process.env.NODE_ENV === 'production' && process.env.SEED_DEMO !== '1') {
    throw new HttpError(403, 'Il reset è disponibile solo con i dati demo attivi (SEED_DEMO=1)');
  }
  if (resetting) throw new HttpError(409, 'Reset già in corso, attendi qualche secondo');
  resetting = true;
  try {
    const { seed } = require('../../prisma/seed');
    await seed(prisma, { reset: true, quiet: true });
  } finally {
    resetting = false;
  }
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE_NAME, opts);
  res.json({ ok: true });
});

module.exports = router;
