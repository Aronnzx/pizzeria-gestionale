const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam, HttpError } = require('../lib/http');
const { auth, requireRole } = require('../middleware/auth');

router.use(auth, requireRole('OWNER'));

const reparto = z.enum(['FORNO', 'CUCINA', 'BAR', 'SALA']);

// GET /users: elenco del personale
router.get('/', async (req, res) => {
  const users = await prisma.user.findMany({ orderBy: [{ ruolo: 'asc' }, { nome: 'asc' }] });
  res.json({ users });
});

// POST /users: nuovo dipendente
router.post(
  '/',
  validate(
    z.object({
      nome: z.string().trim().min(2, 'nome troppo corto').max(80),
      email: z.string().trim().toLowerCase().email('email non valida'),
      password: z.string().min(8, 'almeno 8 caratteri'),
      mansione: z.string().trim().max(40).default(''),
      reparto: reparto.default('SALA'),
    }),
  ),
  async (req, res) => {
    const { password, ...data } = req.body;
    const user = await prisma.user.create({
      data: { ...data, ruolo: 'STAFF', passwordHash: await bcrypt.hash(password, 10) },
    });
    res.status(201).json({ user });
  },
);

// PUT /users/:id: modifica, disattiva/riattiva, reset password
router.put(
  '/:id',
  validate(
    z.object({
      nome: z.string().trim().min(2).max(80).optional(),
      email: z.string().trim().toLowerCase().email().optional(),
      mansione: z.string().trim().max(40).optional(),
      reparto: reparto.optional(),
      attivo: z.boolean().optional(),
      password: z.string().min(8, 'almeno 8 caratteri').optional(),
    }),
  ),
  async (req, res) => {
    const id = idParam(req);
    if (id === req.user.id && req.body.attivo === false) {
      throw new HttpError(400, 'Non puoi disattivare il tuo account');
    }
    const { password, ...data } = req.body;
    if (password) data.passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.update({ where: { id }, data });
    res.json({ user });
  },
);

module.exports = router;
