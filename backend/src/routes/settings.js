const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');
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

module.exports = router;
