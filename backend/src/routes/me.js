const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, HttpError } = require('../lib/http');
const { auth } = require('../middleware/auth');

router.use(auth);

// GET /me: utente collegato e suo ruolo (per i clienti: se il locale lo ricorda con Pizza Personality)
router.get('/', async (req, res) => {
  if (req.user.ruolo !== 'CLIENTE') return res.json({ user: req.user });
  const profilo = await prisma.customer.findUnique({ where: { userId: req.user.id }, select: { id: true } });
  res.json({ user: { ...req.user, ricordami: !!profilo } });
});

// PUT /me/ricordami (clienti): attiva o toglie il consenso a Pizza Personality.
// Togliendolo il profilo viene cancellato (gli ordini restano, senza nome).
router.put('/ricordami', validate(z.object({ attivo: z.boolean() })), async (req, res) => {
  if (req.user.ruolo !== 'CLIENTE') throw new HttpError(403, 'Solo per gli account cliente');
  const profilo = await prisma.customer.findUnique({ where: { userId: req.user.id } });
  if (req.body.attivo && !profilo) {
    await prisma.customer.create({ data: { nome: req.user.nome, consenso: true, userId: req.user.id } });
  } else if (!req.body.attivo && profilo) {
    await prisma.customer.delete({ where: { id: profilo.id } });
  }
  res.json({ ricordami: req.body.attivo });
});

// PUT /me/password: cambio della propria password
router.put(
  '/password',
  validate(z.object({ attuale: z.string().min(1), nuova: z.string().min(8, 'almeno 8 caratteri') })),
  async (req, res) => {
    const ok = await bcrypt.compare(req.body.attuale, req.user.passwordHash);
    if (!ok) throw new HttpError(400, 'La password attuale non è corretta');
    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash: await bcrypt.hash(req.body.nuova, 10) },
    });
    res.json({ ok: true });
  },
);

module.exports = router;
