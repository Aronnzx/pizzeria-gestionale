const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, HttpError } = require('../lib/http');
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

// Registrazione dei clienti: massimo 10 account ogni ora dallo stesso indirizzo
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.REGISTER_RATE_LIMIT) || 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Troppe registrazioni da questa rete. Riprova più tardi.' },
});

const registerSchema = z.object({
  nome: z.string().trim().min(2, 'almeno 2 caratteri').max(40),
  email: z.string().trim().toLowerCase().email('email non valida'),
  password: z.string().min(8, 'almeno 8 caratteri').max(100),
  telefono: z
    .string()
    .trim()
    .max(20)
    .regex(/^[+\d\s]*$/, 'solo numeri, spazi e +')
    .default(''),
  // Pizza Personality: il locale ricorda abitudini e traguardi solo con il consenso
  ricordami: z.boolean().default(false),
});

// POST /auth/register: nuovo account cliente (per ordinare dal tavolo)
router.post('/register', registerLimiter, validate(registerSchema), async (req, res) => {
  const { nome, email, password, telefono, ricordami } = req.body;
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new HttpError(409, 'Esiste già un account con questa email: accedi');
  }
  const user = await prisma.user.create({
    data: {
      nome,
      email,
      ruolo: 'CLIENTE',
      mansione: 'Cliente',
      passwordHash: await bcrypt.hash(password, 10),
      ...(ricordami ? { cliente: { create: { nome, telefono, consenso: true } } } : {}),
    },
  });
  res.cookie(COOKIE_NAME, signToken(user), cookieOptions());
  res.status(201).json({ user });
});

// POST /auth/logout
router.post('/logout', (req, res) => {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(COOKIE_NAME, opts);
  res.json({ ok: true });
});

module.exports = router;
