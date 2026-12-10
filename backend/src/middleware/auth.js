const jwt = require('jsonwebtoken');
const prisma = require('../lib/prisma');

const COOKIE_NAME = 'token';
const SESSION_HOURS = 8; // un turno

function jwtSecret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error('JWT_SECRET mancante o troppo corto (minimo 16 caratteri)');
  return s;
}

function signToken(user) {
  return jwt.sign({ sub: user.id, ruolo: user.ruolo }, jwtSecret(), { expiresIn: `${SESSION_HOURS}h` });
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_HOURS * 60 * 60 * 1000,
  };
}

/**
 * Verifica il JWT (cookie httpOnly, oppure header Authorization per i test con Postman).
 * Ricarica l'utente dal database: un dipendente disattivato non entra più
 * anche se ha ancora un token valido.
 */
async function auth(req, res, next) {
  let token = req.cookies?.[COOKIE_NAME];
  const h = req.headers.authorization;
  if (!token && h && h.startsWith('Bearer ')) token = h.slice(7);
  if (!token) return res.status(401).json({ error: 'Accesso richiesto' });

  let payload;
  try {
    payload = jwt.verify(token, jwtSecret());
  } catch {
    return res.status(401).json({ error: 'Sessione scaduta, accedi di nuovo' });
  }

  const user = await prisma.user.findUnique({ where: { id: Number(payload.sub) } });
  if (!user || !user.attivo) {
    res.clearCookie(COOKIE_NAME, { path: '/' });
    return res.status(401).json({ error: 'Account non attivo' });
  }
  req.user = user;
  next();
}

/**
 * Ruoli e gruppi usati dalle rotte. Il controllo è sempre qui nel backend:
 * nascondere un pulsante nel frontend non basta.
 *   PERSONALE  tutti gli account del locale (non i clienti)
 *   SERVIZIO   chi gestisce tavoli e conti: titolare, cassa e sala
 *   SALA       chi prende le comande, gestisce menù, magazzino e clienti e cambia lo stato dei piatti: titolare e sala
 *   CASSA      chi incassa e chiude i conti: titolare e cassa
 *   CODA       pizzeria, cucina e bar: vedono solo la coda del proprio reparto, senza modificarla
 */
const RUOLI = {
  PERSONALE: ['OWNER', 'CASSA', 'SALA', 'PIZZERIA', 'CUCINA', 'BAR'],
  SERVIZIO: ['OWNER', 'CASSA', 'SALA'],
  SALA: ['OWNER', 'SALA'],
  CASSA: ['OWNER', 'CASSA'],
  CODA: ['PIZZERIA', 'CUCINA', 'BAR'],
};
/** Reparto di cui si occupa un ruolo di produzione (null = tutti i reparti). */
const REPARTO_DEL_RUOLO = { PIZZERIA: 'FORNO', CUCINA: 'CUCINA', BAR: 'BAR' };
const repartoDi = (user) => REPARTO_DEL_RUOLO[user?.ruolo] || null;

/** Consente la rotta solo ai ruoli indicati: altrimenti 403. */
function requireRole(...ruoli) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Accesso richiesto' });
    if (!ruoli.includes(req.user.ruolo)) {
      return res.status(403).json({ error: 'Non hai i permessi per questa operazione' });
    }
    next();
  };
}

module.exports = { auth, requireRole, signToken, cookieOptions, COOKIE_NAME, RUOLI, repartoDi };
