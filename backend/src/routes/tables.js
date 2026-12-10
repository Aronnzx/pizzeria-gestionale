const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam, HttpError, money } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');
const orders = require('../services/orders');
const { getSettings } = require('../services/settings');
const { setNewCode, clearStaleReservations } = require('../services/tables');

// Tavoli e comande: titolare, cassa e sala (la configurazione dei tavoli solo il titolare)
router.use(auth, requireRole(...RUOLI.SERVIZIO));

// GET /tables: mappa tavoli con lo stato e un riepilogo della comanda aperta
router.get('/', async (req, res) => {
  await clearStaleReservations();
  const settings = await getSettings();
  const tables = await prisma.table.findMany({
    orderBy: { numero: 'asc' },
    include: {
      orders: {
        where: { stato: 'APERTO' },
        include: {
          items: { include: { product: { select: { nome: true, immagine: true } } } },
          customer: { select: { id: true, nome: true } },
        },
      },
    },
  });
  res.json({
    tables: tables.map(({ orders: open, ...t }) => {
      const o = open[0];
      if (!o) return { ...t, ordine: null };
      const live = o.items.filter((i) => i.stato !== 'ANNULLATO');
      const has = (st) => live.some((i) => i.stato === st);
      // stato complessivo della comanda, per la lista "Comande attive"
      const fase = !live.length ? 'VUOTA' : has('PRONTO') ? 'PRONTO' : has('IN_PREPARAZIONE') ? 'IN_PREPARAZIONE' : has('INVIATO') ? 'INVIATO' : 'SERVITO';
      const parziale = live.reduce((s, i) => s + i.quantita * Number(i.prezzoUnitario), 0);
      return {
        ...t,
        ordine: {
          id: o.id,
          coperti: o.coperti,
          cliente: o.customer,
          apertoIl: o.apertoIl,
          piatti: live.reduce((s, i) => s + i.quantita, 0),
          inCucina: live.filter((i) => ['INVIATO', 'IN_PREPARAZIONE'].includes(i.stato)).reduce((s, i) => s + i.quantita, 0),
          pronti: live.filter((i) => i.stato === 'PRONTO').map((i) => ({ id: i.id, quantita: i.quantita, nome: i.product.nome })),
          parziale: money(parziale),
          totale: money(parziale + o.coperti * Number(settings.coperto)),
          fase,
        },
      };
    }),
  });
});

// GET /tables/:id/order: comanda aperta del tavolo (o null)
router.get('/:id/order', async (req, res) => {
  const tableId = idParam(req);
  const table = await prisma.table.findUnique({ where: { id: tableId } });
  if (!table) throw new HttpError(404, 'Tavolo non trovato');
  const open = await prisma.order.findFirst({ where: { tableId, stato: 'APERTO' } });
  res.json({ table, order: open ? await orders.withTotals(await orders.loadOrder(open.id)) : null });
});

// POST /tables/:id/orders: apre la comanda del tavolo
router.post(
  '/:id/orders',
  validate(z.object({ coperti: z.number().int().min(1).max(40) })),
  async (req, res) => {
    const order = await orders.openTable(idParam(req), req.body.coperti, req.user.id);
    res.status(201).json({ order });
  },
);

// PATCH /tables/:id/reservation: prenota un tavolo libero per stasera (o annulla con ora = null)
router.patch(
  '/:id/reservation',
  validate(
    z.object({
      ora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'formato HH:MM').nullable(),
      nome: z.string().trim().max(60).default(''),
    }),
  ),
  async (req, res) => {
    const id = idParam(req);
    const table = await prisma.table.findUnique({ where: { id } });
    if (!table) throw new HttpError(404, 'Tavolo non trovato');
    if (req.body.ora && table.stato !== 'LIBERO') throw new HttpError(409, `Il tavolo ${table.numero} è occupato`);
    const updated = await prisma.table.update({
      where: { id },
      data: { riservatoAlle: req.body.ora, riservatoNome: req.body.ora ? req.body.nome : '', riservatoIl: req.body.ora ? new Date() : null },
    });
    res.json({ table: updated });
  },
);

// --- configurazione tavoli (titolare) ---
const tableSchema = z.object({
  numero: z.number().int().min(1).max(999),
  posti: z.number().int().min(1).max(40).default(4),
  zona: z.string().trim().min(2).max(40).default('Sala principale'),
});

router.post('/', requireRole('OWNER'), validate(tableSchema), async (req, res) => {
  const table = await prisma.table.create({ data: req.body });
  res.status(201).json({ table: await setNewCode(table.id) });
});

// POST /tables/:id/codice (titolare): nuovo codice QR (il vecchio QR smette di funzionare)
router.post('/:id/codice', requireRole('OWNER'), async (req, res) => {
  const id = idParam(req);
  if (!(await prisma.table.findUnique({ where: { id } }))) throw new HttpError(404, 'Tavolo non trovato');
  res.json({ table: await setNewCode(id) });
});

router.put('/:id', requireRole('OWNER'), validate(tableSchema.partial()), async (req, res) => {
  res.json({ table: await prisma.table.update({ where: { id: idParam(req) }, data: req.body }) });
});

router.delete('/:id', requireRole('OWNER'), async (req, res) => {
  const id = idParam(req);
  const table = await prisma.table.findUnique({ where: { id }, include: { _count: { select: { orders: true } } } });
  if (!table) throw new HttpError(404, 'Tavolo non trovato');
  if (table.stato !== 'LIBERO') throw new HttpError(409, 'Il tavolo è occupato');
  if (table._count.orders) throw new HttpError(409, 'Il tavolo ha ordini nello storico e non si può eliminare');
  await prisma.table.delete({ where: { id } });
  res.json({ ok: true });
});

module.exports = router;
