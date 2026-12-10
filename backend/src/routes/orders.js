const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate, idParam, startOfDay } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');
const orders = require('../services/orders');

// Comande: titolare, cassa e sala vedono e gestiscono tavoli e conti.
// Aggiungere piatti e collegare un cliente: titolare e sala. Chiudere il conto (incasso): titolare e cassa.
router.use(auth, requireRole(...RUOLI.SERVIZIO));

// GET /orders/export.csv?from=YYYY-MM-DD&to=YYYY-MM-DD (titolare)
router.get(
  '/export.csv',
  requireRole('OWNER'),
  validate(
    z.object({
      from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }),
    'query',
  ),
  async (req, res) => {
    const from = req.valid.from ? new Date(`${req.valid.from}T00:00:00`) : startOfDay();
    const to = req.valid.to ? new Date(`${req.valid.to}T00:00:00`) : startOfDay();
    to.setDate(to.getDate() + 1);
    const list = await prisma.order.findMany({
      where: { stato: 'CHIUSO', chiusoIl: { gte: from, lt: to } },
      include: orders.orderInclude,
      orderBy: { chiusoIl: 'asc' },
    });
    const num = (n) => Number(n).toFixed(2).replace('.', ',');
    const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
    const fmt = (d) => d.toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' });
    const rows = [['Ordine', 'Tavolo', 'Aperto', 'Chiuso', 'Coperti', 'Pagamento', 'Totale', 'Cameriere', 'Piatti'].join(';')];
    for (const o of list) {
      const piatti = o.items
        .filter((i) => i.stato !== 'ANNULLATO')
        .map((i) => `${i.quantita}x ${i.product.nome}`)
        .join(', ');
      rows.push([o.id, o.table.numero, fmt(o.apertoIl), fmt(o.chiusoIl), o.coperti, o.pagamento || '', num(o.totale), q(o.user.nome), q(piatti)].join(';'));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="ordini-${req.valid.from || 'oggi'}.csv"`);
    res.send('﻿' + rows.join('\r\n')); // BOM: Excel legge gli accenti
  },
);

// GET /orders/:id
router.get('/:id', async (req, res) => {
  res.json({ order: await orders.withTotals(await orders.loadOrder(idParam(req))) });
});

// PATCH /orders/:id: numero di coperti
router.patch('/:id', validate(z.object({ coperti: z.number().int().min(1).max(40) })), async (req, res) => {
  res.json({ order: await orders.setCoperti(idParam(req), req.body.coperti) });
});

// PATCH /orders/:id/customer: collega o scollega il cliente abituale seduto al tavolo
router.patch(
  '/:id/customer',
  requireRole(...RUOLI.SALA),
  validate(z.object({ customerId: z.number().int().positive().nullable() })),
  async (req, res) => {
    res.json({ order: await orders.setCustomer(idParam(req), req.body.customerId) });
  },
);

// DELETE /orders/:id: libera un tavolo aperto per errore (solo se vuoto)
router.delete('/:id', async (req, res) => {
  await orders.discardEmpty(idParam(req));
  res.json({ ok: true });
});

// POST /orders/:id/items: aggiunge piatti e li invia in cucina
router.post(
  '/:id/items',
  requireRole(...RUOLI.SALA),
  validate(
    z.object({
      items: z
        .array(
          z.object({
            productId: z.number().int().positive(),
            quantita: z.number().int().min(1).max(50),
            note: z.string().trim().max(120).optional(),
          }),
        )
        .min(1, 'aggiungi almeno un piatto')
        .max(60),
    }),
  ),
  async (req, res) => {
    res.status(201).json({ order: await orders.addItems(idParam(req), req.body.items) });
  },
);

// POST /orders/:id/request-bill: il tavolo chiede il conto
router.post('/:id/request-bill', async (req, res) => {
  res.json({ order: await orders.requestBill(idParam(req)) });
});

// POST /orders/:id/close: chiude il conto e libera il tavolo
router.post(
  '/:id/close',
  requireRole(...RUOLI.CASSA),
  validate(z.object({ pagamento: z.enum(['CONTANTI', 'CARTA']) })),
  async (req, res) => {
    res.json({ order: await orders.closeOrder(idParam(req), req.body.pagamento) });
  },
);

module.exports = router;
