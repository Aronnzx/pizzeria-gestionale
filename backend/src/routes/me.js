const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, HttpError } = require('../lib/http');
const { auth } = require('../middleware/auth');

router.use(auth);

// GET /me: utente collegato e suo ruolo
router.get('/', (req, res) => res.json({ user: req.user }));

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
