const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');
const personality = require('../services/personality');

// Pizza Personality: solo chi lavora in sala (titolare, cassa, sala)
router.use(auth, requireRole(...RUOLI.SERVIZIO));

// "ritratto" = usa il ritratto personale del cliente (se ce l'ha)
const avatarKey = z.enum([...Object.keys(personality.AVATAR), 'ritratto']);
const ritratto = z.union([z.literal(''), z.enum(Object.keys(personality.RITRATTI))]);
const testo = (max) => z.string().trim().max(max);
const telefono = z
  .string()
  .trim()
  .max(20)
  .regex(/^[+\d\s]*$/, 'solo numeri, spazi e +')
  .transform((s) => s.replace(/\s+/g, ' '));

// GET /customers?q=testo
router.get('/', validate(z.object({ q: z.string().trim().max(60).optional() }), 'query'), async (req, res) => {
  res.json({ customers: await personality.list(req.valid.q) });
});

// POST /customers: nuovo profilo, solo con il consenso del cliente
router.post(
  '/',
  validate(
    z.object({
      nome: z.string().trim().min(2, 'almeno 2 caratteri').max(40),
      telefono: telefono.optional(),
      note: z.string().trim().max(200).optional(),
      preferito: testo(60).optional(),
      titoloPersonale: testo(40).optional(),
      consenso: z.literal(true, { errorMap: () => ({ message: 'serve il consenso del cliente' }) }),
    }),
  ),
  async (req, res) => {
    const c = await prisma.customer.create({ data: req.body });
    res.status(201).json({ customer: await personality.profile(c.id) });
  },
);

// GET /customers/:id: scheda completa
router.get('/:id', async (req, res) => {
  res.json({ customer: await personality.profile(idParam(req)) });
});

// PATCH /customers/:id: nome, telefono, note, avatar scelto a mano (null = automatico)
router.patch(
  '/:id',
  validate(
    z.object({
      nome: z.string().trim().min(2).max(40).optional(),
      telefono: telefono.optional(),
      note: z.string().trim().max(200).optional(),
      preferito: testo(60).optional(),
      titoloPersonale: testo(40).optional(),
      ritratto: ritratto.optional(),
      avatar: avatarKey.nullable().optional(),
    }),
  ),
  async (req, res) => {
    const id = idParam(req);
    await personality.getCustomer(id);
    await prisma.customer.update({ where: { id }, data: req.body });
    res.json({ customer: await personality.profile(id) });
  },
);

// POST /customers/:id/events/seen: la festa è stata mostrata, non ripeterla
router.post('/:id/events/seen', validate(z.object({ ids: z.array(z.number().int().positive()).max(50).optional() })), async (req, res) => {
  const customerId = idParam(req);
  const r = await prisma.customerEvent.updateMany({
    where: { customerId, vistoIl: null, ...(req.body.ids ? { id: { in: req.body.ids } } : {}) },
    data: { vistoIl: new Date() },
  });
  res.json({ updated: r.count });
});

// DELETE /customers/:id (titolare): cancella il profilo; gli ordini restano, senza cliente
router.delete('/:id', requireRole('OWNER'), async (req, res) => {
  const id = idParam(req);
  await personality.getCustomer(id);
  await prisma.customer.delete({ where: { id } });
  res.json({ ok: true });
});

module.exports = router;
