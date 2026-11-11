const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate } = require('../lib/http');
const { auth } = require('../middleware/auth');

router.use(auth);

/** Notifiche visibili all'utente: le sue personali e quelle del suo reparto (il titolare vede la sala). */
function visibleWhere(user) {
  const reparti = [user.reparto];
  if (user.ruolo === 'OWNER' && !reparti.includes('SALA')) reparti.push('SALA');
  const since = new Date(Date.now() - 12 * 60 * 60 * 1000);
  return { letta: false, creataIl: { gte: since }, OR: [{ userId: user.id }, { reparto: { in: reparti } }] };
}

// GET /notifications: avvisi non letti
router.get('/', async (req, res) => {
  const notifications = await prisma.notification.findMany({
    where: visibleWhere(req.user),
    orderBy: { creataIl: 'desc' },
    take: 20,
  });
  res.json({ notifications });
});

// POST /notifications/read: segna come letti (tutti, o quelli indicati)
router.post('/read', validate(z.object({ ids: z.array(z.number().int().positive()).optional() })), async (req, res) => {
  const where = visibleWhere(req.user);
  if (req.body.ids) where.id = { in: req.body.ids };
  const r = await prisma.notification.updateMany({ where, data: { letta: true } });
  res.json({ aggiornate: r.count });
});

module.exports = router;
