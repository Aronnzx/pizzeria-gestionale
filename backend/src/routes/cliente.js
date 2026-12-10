const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, HttpError } = require('../lib/http');
const { auth, requireRole } = require('../middleware/auth');
const orders = require('../services/orders');
const { normalizeCode, clearStaleReservations } = require('../services/tables');

// Area cliente: ordinare dal tavolo (codice del QR), vedere il preconto e chiedere il conto.
// Solo account CLIENTE: il personale usa le rotte di tavoli e comande.
router.use(auth, requireRole('CLIENTE'));

// Contro chi prova codici a caso: 20 codici sbagliati ogni 15 minuti per account
const codeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.CODE_RATE_LIMIT) || 20,
  keyGenerator: (req) => `cliente-${req.user.id}`,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Troppi codici sbagliati. Riprova tra qualche minuto o chiedi al personale.' },
});

async function tableByCode(raw) {
  const codice = normalizeCode(raw);
  if (codice.length < 4 || codice.length > 12) throw new HttpError(404, 'Codice del tavolo non valido: controlla il QR o chiedi al personale');
  await clearStaleReservations();
  const table = await prisma.table.findUnique({ where: { codice } });
  if (!table) throw new HttpError(404, 'Codice del tavolo non valido: controlla il QR o chiedi al personale');
  return table;
}

const openOrderOf = (tableId) => prisma.order.findFirst({ where: { tableId, stato: 'APERTO' }, select: { id: true } });

/** Preconto per il cliente: piatti (senza gli annullati), stato di preparazione e totale. Niente dati del personale. */
async function preconto(orderId) {
  const o = await orders.withTotals(await orders.loadOrder(orderId));
  return {
    id: o.id,
    apertoIl: o.apertoIl,
    coperti: o.coperti,
    contoRichiesto: o.table.stato === 'CONTO',
    righe: o.items
      .filter((i) => i.stato !== 'ANNULLATO')
      .map((i) => ({
        id: i.id,
        nome: i.product.nome,
        immagine: i.product.immagine,
        quantita: i.quantita,
        prezzoUnitario: i.prezzoUnitario,
        note: i.note,
        stato: i.stato,
        daCliente: i.daCliente,
        inviatoIl: i.inviatoIl,
      })),
    conto: o.conto,
  };
}

const tavoloInfo = (t) => ({
  codice: t.codice,
  numero: t.numero,
  zona: t.zona,
  posti: t.posti,
  stato: t.stato,
  prenotato: !!t.riservatoAlle,
});

// GET /cliente/tavolo/:codice: il tavolo del QR e, se è aperto, il preconto
router.get('/tavolo/:codice', codeLimiter, async (req, res) => {
  const table = await tableByCode(req.params.codice);
  const open = await openOrderOf(table.id);
  res.json({ tavolo: tavoloInfo(table), conto: open ? await preconto(open.id) : null });
});

// POST /cliente/tavolo/:codice/ordine: invia il carrello in cucina (apre il tavolo se è libero)
router.post(
  '/tavolo/:codice/ordine',
  codeLimiter,
  validate(
    z.object({
      coperti: z.number().int().min(1).max(40).optional(),
      items: z
        .array(
          z.object({
            productId: z.number().int().positive(),
            quantita: z.number().int().min(1).max(20),
            note: z.string().trim().max(120).optional(),
          }),
        )
        .min(1, 'il carrello è vuoto')
        .max(40),
    }),
  ),
  async (req, res) => {
    const table = await tableByCode(req.params.codice);
    let open = await openOrderOf(table.id);
    if (!open) {
      if (table.riservatoAlle) {
        throw new HttpError(409, `Il tavolo ${table.numero} è prenotato: chiedi al personale di farti accomodare`);
      }
      if (!req.body.coperti) throw new HttpError(400, 'Indica quante persone siete al tavolo');
      try {
        open = await orders.openTable(table.id, req.body.coperti, req.user.id);
      } catch (e) {
        // aperto da qualcun altro nello stesso istante: si aggiunge alla stessa comanda
        open = e instanceof HttpError && e.status === 409 ? await openOrderOf(table.id) : null;
        if (!open) throw e;
      }
    }
    await orders.addItems(open.id, req.body.items, { daCliente: true });

    // Pizza Personality: il cliente con profilo (consenso dato) viene collegato al tavolo
    const profilo = await prisma.customer.findUnique({ where: { userId: req.user.id }, select: { id: true } });
    if (profilo) {
      const o = await prisma.order.findUnique({ where: { id: open.id }, select: { customerId: true } });
      if (!o.customerId) await orders.setCustomer(open.id, profilo.id).catch(() => {}); // già seduto a un altro tavolo: si salta
    }

    const n = req.body.items.reduce((s, i) => s + i.quantita, 0);
    await prisma.notification.create({
      data: { reparto: 'SALA', messaggio: `Tavolo ${table.numero}: nuovo ordine dal cliente (${n} ${n === 1 ? 'piatto' : 'piatti'})` },
    });
    res.status(201).json({ tavolo: tavoloInfo(await prisma.table.findUnique({ where: { id: table.id } })), conto: await preconto(open.id) });
  },
);

// POST /cliente/tavolo/:codice/conto: il cliente chiede il conto alla cassa
router.post('/tavolo/:codice/conto', codeLimiter, async (req, res) => {
  const table = await tableByCode(req.params.codice);
  const open = await openOrderOf(table.id);
  if (!open) throw new HttpError(409, 'Il tavolo non ha ancora ordinato niente');
  if (table.stato !== 'CONTO') {
    await orders.requestBill(open.id);
    await prisma.notification.create({ data: { reparto: 'SALA', messaggio: `Tavolo ${table.numero}: il cliente chiede il conto` } });
  }
  res.json({ tavolo: tavoloInfo(await prisma.table.findUnique({ where: { id: table.id } })), conto: await preconto(open.id) });
});

module.exports = router;
