const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate } = require('../lib/http');
const { auth, requireRole } = require('../middleware/auth');
const { getSettings } = require('../services/settings');

router.use(auth);

const ora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'formato HH:MM');

// GET /settings (tutti: serve per il coperto e il nome del locale)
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
    }),
  ),
  async (req, res) => {
    await getSettings();
    const settings = await prisma.settings.update({ where: { id: 1 }, data: req.body });
    res.json({ settings });
  },
);

module.exports = router;
