const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam, HttpError } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');

// Menù interno (anche i piatti esauriti): titolare e sala (la cassa non gestisce il menù). Il menù pubblico è in routes/public.js
router.use(auth, requireRole(...RUOLI.SALA));

const productSchema = z.object({
  nome: z.string().trim().min(2, 'nome troppo corto').max(60),
  descrizione: z.string().trim().max(200).default(''),
  prezzo: z.coerce.number().positive('il prezzo deve essere maggiore di zero').max(9999),
  disponibile: z.boolean().default(true),
  immagine: z
    .string()
    .trim()
    .max(300)
    .regex(/^(\/img(\/[\w-]+)+\.(jpg|jpeg|png|webp)|https:\/\/\S+)?$/, 'immagine: usa una foto della galleria o un indirizzo https')
    .default(''),
  reparto: z.enum(['FORNO', 'CUCINA', 'BAR']),
  categoryId: z.number().int().positive(),
});

// GET /products: menu (titolare e sala)
router.get('/', async (req, res) => {
  const products = await prisma.product.findMany({
    include: { category: true },
    orderBy: [{ category: { ordine: 'asc' } }, { id: 'asc' }], // ordine del menu
  });
  res.json({ products });
});

// POST /products (titolare)
router.post('/', requireRole('OWNER'), validate(productSchema), async (req, res) => {
  const product = await prisma.product.create({ data: req.body, include: { category: true } });
  res.status(201).json({ product });
});

// PUT /products/:id (titolare): il nuovo prezzo vale solo per le comande future
router.put('/:id', requireRole('OWNER'), validate(productSchema.partial()), async (req, res) => {
  const product = await prisma.product.update({
    where: { id: idParam(req) },
    data: req.body,
    include: { category: true },
  });
  res.json({ product });
});

// DELETE /products/:id (titolare): solo se mai ordinato, altrimenti si segna non disponibile
router.delete('/:id', requireRole('OWNER'), async (req, res) => {
  const id = idParam(req);
  const used = await prisma.orderItem.count({ where: { productId: id } });
  if (used) {
    throw new HttpError(409, 'Il prodotto compare in ordini passati: segnalo come non disponibile invece di eliminarlo');
  }
  await prisma.product.delete({ where: { id } });
  res.json({ ok: true });
});

// PATCH /products/:id/availability (titolare e sala): segna esaurito / disponibile
router.patch('/:id/availability', validate(z.object({ disponibile: z.boolean() })), async (req, res) => {
  const product = await prisma.product.update({
    where: { id: idParam(req) },
    data: { disponibile: req.body.disponibile },
    include: { category: true },
  });
  res.json({ product });
});

module.exports = router;
