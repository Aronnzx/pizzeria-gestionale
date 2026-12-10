const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam, HttpError } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');

// Menù interno (anche i piatti esauriti): titolare e sala (la cassa non gestisce il menù)
router.use(auth, requireRole(...RUOLI.SALA));

const schema = z.object({
  nome: z.string().trim().min(2).max(40),
  ordine: z.number().int().min(0).max(999).default(0),
});

router.get('/', async (req, res) => {
  const categories = await prisma.category.findMany({ orderBy: [{ ordine: 'asc' }, { nome: 'asc' }] });
  res.json({ categories });
});

router.post('/', requireRole('OWNER'), validate(schema), async (req, res) => {
  res.status(201).json({ category: await prisma.category.create({ data: req.body }) });
});

router.put('/:id', requireRole('OWNER'), validate(schema.partial()), async (req, res) => {
  res.json({ category: await prisma.category.update({ where: { id: idParam(req) }, data: req.body }) });
});

router.delete('/:id', requireRole('OWNER'), async (req, res) => {
  const id = idParam(req);
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count) throw new HttpError(409, 'La categoria contiene prodotti: spostali prima di eliminarla');
  await prisma.category.delete({ where: { id } });
  res.json({ ok: true });
});

module.exports = router;
