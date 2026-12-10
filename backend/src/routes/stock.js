const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam, HttpError } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');

router.use(auth, requireRole(...RUOLI.SALA));

const itemSchema = z.object({
  nome: z.string().trim().min(2, 'nome troppo corto').max(60),
  categoria: z.string().trim().min(2).max(40).default('Altro'),
  unita: z.string().trim().min(1).max(15).default('kg'),
  quantita: z.coerce.number().min(0).max(1_000_000).default(0),
  sogliaMinima: z.coerce.number().min(0).max(1_000_000).default(0),
});

// GET /stock: magazzino (titolare e sala)
router.get('/', async (req, res) => {
  const items = await prisma.stockItem.findMany({ orderBy: [{ categoria: 'asc' }, { nome: 'asc' }] });
  res.json({ items });
});

// POST /stock (titolare): nuovo articolo
router.post('/', requireRole('OWNER'), validate(itemSchema), async (req, res) => {
  res.status(201).json({ item: await prisma.stockItem.create({ data: req.body }) });
});

// PUT /stock/:id (titolare)
router.put('/:id', requireRole('OWNER'), validate(itemSchema.partial()), async (req, res) => {
  res.json({ item: await prisma.stockItem.update({ where: { id: idParam(req) }, data: req.body }) });
});

// DELETE /stock/:id (titolare)
router.delete('/:id', requireRole('OWNER'), async (req, res) => {
  await prisma.stockItem.delete({ where: { id: idParam(req) } });
  res.json({ ok: true });
});

// PATCH /stock/:id/adjust (titolare e sala): carico (+) o scarico (-) della merce
router.patch(
  '/:id/adjust',
  validate(z.object({ delta: z.coerce.number().refine((n) => n !== 0, 'quantità diversa da zero').refine((n) => Math.abs(n) <= 100000, 'quantità troppo grande') })),
  async (req, res) => {
    const id = idParam(req);
    const item = await prisma.stockItem.findUnique({ where: { id } });
    if (!item) throw new HttpError(404, 'Articolo non trovato');
    const next = Math.round((Number(item.quantita) + req.body.delta) * 100) / 100;
    if (next < 0) throw new HttpError(409, `In magazzino ci sono solo ${Number(item.quantita)} ${item.unita} di ${item.nome}`);
    res.json({ item: await prisma.stockItem.update({ where: { id }, data: { quantita: next } }) });
  },
);

module.exports = router;
