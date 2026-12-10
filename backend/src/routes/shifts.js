const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam, HttpError, startOfDay } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');

router.use(auth, requireRole(...RUOLI.PERSONALE));

const rangeSchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** Intervallo richiesto; di default la settimana corrente (lunedì-domenica). */
function range(q) {
  let from;
  if (q.from) from = new Date(`${q.from}T00:00:00`);
  else {
    from = startOfDay();
    from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  }
  let to;
  if (q.to) {
    to = new Date(`${q.to}T00:00:00`);
    to.setDate(to.getDate() + 1);
  } else {
    to = new Date(from);
    to.setDate(to.getDate() + 7);
  }
  return { gte: from, lt: to };
}

const userSelect = { select: { id: true, nome: true, mansione: true, reparto: true, attivo: true } };

// GET /shifts/me: i miei turni (tutto il personale)
router.get('/me', validate(rangeSchema, 'query'), async (req, res) => {
  const shifts = await prisma.shift.findMany({
    where: { userId: req.user.id, inizio: range(req.valid) },
    orderBy: { inizio: 'asc' },
  });
  res.json({ shifts });
});

// GET /shifts: turni di tutti (titolare)
router.get('/', requireRole('OWNER'), validate(rangeSchema, 'query'), async (req, res) => {
  const shifts = await prisma.shift.findMany({
    where: { inizio: range(req.valid) },
    include: { user: userSelect },
    orderBy: [{ inizio: 'asc' }],
  });
  res.json({ shifts });
});

const shiftSchema = z
  .object({
    userId: z.number().int().positive(),
    inizio: z.coerce.date(),
    fine: z.coerce.date(),
    ruolo: z.enum(['FORNO', 'CUCINA', 'BAR', 'SALA']),
  })
  .refine((s) => s.fine > s.inizio, { message: 'la fine deve essere dopo l\'inizio', path: ['fine'] })
  .refine((s) => s.fine - s.inizio <= 16 * 3600 * 1000, { message: 'un turno dura al massimo 16 ore', path: ['fine'] });

// POST /shifts (titolare)
router.post('/', requireRole('OWNER'), validate(shiftSchema), async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.body.userId } });
  if (!user || !user.attivo) throw new HttpError(400, 'Dipendente non trovato o non attivo');
  const overlap = await prisma.shift.findFirst({
    where: { userId: user.id, inizio: { lt: req.body.fine }, fine: { gt: req.body.inizio } },
  });
  if (overlap) throw new HttpError(409, `${user.nome} ha già un turno in quell'orario`);
  const shift = await prisma.shift.create({ data: req.body, include: { user: userSelect } });
  res.status(201).json({ shift });
});

// PUT /shifts/:id (titolare)
router.put('/:id', requireRole('OWNER'), validate(shiftSchema), async (req, res) => {
  const shift = await prisma.shift.update({ where: { id: idParam(req) }, data: req.body, include: { user: userSelect } });
  res.json({ shift });
});

// DELETE /shifts/:id (titolare)
router.delete('/:id', requireRole('OWNER'), async (req, res) => {
  await prisma.shift.delete({ where: { id: idParam(req) } });
  res.json({ ok: true });
});

module.exports = router;
