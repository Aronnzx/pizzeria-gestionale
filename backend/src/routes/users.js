const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam, HttpError } = require('../lib/http');
const { auth, requireRole } = require('../middleware/auth');

router.use(auth, requireRole('OWNER'));

// Ruoli assegnabili dal titolare (il titolare non si crea da qui, i clienti si registrano da soli)
const ruolo = z.enum(['CASSA', 'SALA', 'PIZZERIA', 'CUCINA', 'BAR']);
// Reparto di lavoro (turni e avvisi) che corrisponde al ruolo
const REPARTO = { CASSA: 'SALA', SALA: 'SALA', PIZZERIA: 'FORNO', CUCINA: 'CUCINA', BAR: 'BAR' };

// GET /users: elenco del personale (senza gli account dei clienti)
router.get('/', async (req, res) => {
  const users = await prisma.user.findMany({
    where: { ruolo: { not: 'CLIENTE' } },
    orderBy: [{ ruolo: 'asc' }, { nome: 'asc' }],
  });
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
      ruolo: ruolo.default('SALA'),
    }),
  ),
  async (req, res) => {
    const { password, ...data } = req.body;
    const user = await prisma.user.create({
      data: { ...data, reparto: REPARTO[data.ruolo], passwordHash: await bcrypt.hash(password, 10) },
    });
    res.status(201).json({ user });
  },
);

// PUT /users/:id: modifica, cambio ruolo, disattiva/riattiva, reset password
router.put(
  '/:id',
  validate(
    z.object({
      nome: z.string().trim().min(2).max(80).optional(),
      email: z.string().trim().toLowerCase().email().optional(),
      mansione: z.string().trim().max(40).optional(),
      ruolo: ruolo.optional(),
      attivo: z.boolean().optional(),
      password: z.string().min(8, 'almeno 8 caratteri').optional(),
    }),
  ),
  async (req, res) => {
    const id = idParam(req);
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target || target.ruolo === 'CLIENTE') throw new HttpError(404, 'Dipendente non trovato');
    if (id === req.user.id && req.body.attivo === false) {
      throw new HttpError(400, 'Non puoi disattivare il tuo account');
    }
    if (target.ruolo === 'OWNER' && req.body.ruolo) throw new HttpError(400, 'Il ruolo del titolare non si cambia');
    const { password, ...data } = req.body;
    if (data.ruolo) data.reparto = REPARTO[data.ruolo];
    if (password) data.passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.update({ where: { id }, data });
    res.json({ user });
  },
);

module.exports = router;
