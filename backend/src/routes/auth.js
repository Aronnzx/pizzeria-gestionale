const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate } = require('../lib/http');
const { signToken, cookieOptions, COOKIE_NAME } = require('../middleware/auth');

// Massimo 10 tentativi ogni 15 minuti per indirizzo IP + email
// (la chiave include l'email perché dietro il proxy del frontend molti utenti possono avere lo stesso IP)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip || '')}|${String(req.body?.email || '').toLowerCase()}`,
  limit: Number(process.env.LOGIN_RATE_LIMIT) || 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Troppi tentativi di accesso. Riprova tra 15 minuti.' },
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('email non valida'),
  password: z.string().min(1, 'password obbligatoria'),
});

// POST /auth/login
router.post('/login', loginLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  // stesso messaggio per email o password sbagliate
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return res.status(401).json({ error: 'Email o password non corretti' });
  if (!user.attivo) return res.status(403).json({ error: 'Account disattivato: chiedi al titolare di riattivarlo' });

  res.cookie(COOKIE_NAME, signToken(user), cookieOptions());
  res.json({ user });
});

// POST /auth/logout
router.post('/logout', (req, res) => {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE_NAME, opts);
  res.json({ ok: true });
});

module.exports = router;
