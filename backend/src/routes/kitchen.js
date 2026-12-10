const router = require('express').Router();
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { validate } = require('../lib/http');
const { auth, requireRole, RUOLI, repartoDi } = require('../middleware/auth');

router.use(auth, requireRole(...RUOLI.PERSONALE));

// GET /kitchen/queue?reparto=FORNO&vista=coda|pronti
// Coda in ordine di arrivo: la comanda più vecchia è la prima da preparare.
// Pizzeria e cucina vedono sempre e solo il proprio reparto, qualunque filtro chiedano.
router.get(
  '/queue',
  validate(
    z.object({
      reparto: z.enum(['TUTTI', 'FORNO', 'CUCINA', 'BAR']).default('TUTTI'),
      vista: z.enum(['coda', 'pronti']).default('coda'),
    }),
    'query',
  ),
  async (req, res) => {
    const { vista } = req.valid;
    const reparto = repartoDi(req.user) || req.valid.reparto;
    const items = await prisma.orderItem.findMany({
      where: {
        order: { stato: 'APERTO' },
        stato: { in: vista === 'coda' ? ['INVIATO', 'IN_PREPARAZIONE'] : ['PRONTO'] },
        ...(reparto !== 'TUTTI' ? { reparto } : {}),
      },
      include: {
        product: { select: { id: true, nome: true, immagine: true, category: { select: { nome: true } } } },
        order: { select: { id: true, table: { select: { numero: true } } } },
      },
      orderBy: [{ inviatoIl: 'asc' }, { id: 'asc' }],
    });

    // raggruppa per invio (stessa comanda, stesso momento)
    const groups = new Map();
    for (const it of items) {
      const key = `${it.orderId}-${it.inviatoIl.getTime()}`;
      if (!groups.has(key)) {
        groups.set(key, { key, orderId: it.orderId, tavolo: it.order.table.numero, inviatoIl: it.inviatoIl, items: [] });
      }
      const { order, ...rest } = it;
      groups.get(key).items.push(rest);
    }
    const counts = await prisma.orderItem.groupBy({
      by: ['stato'],
      where: {
        order: { stato: 'APERTO' },
        stato: { in: ['INVIATO', 'IN_PREPARAZIONE', 'PRONTO'] },
        ...(reparto !== 'TUTTI' ? { reparto } : {}),
      },
      _count: { _all: true },
    });
    const c = Object.fromEntries(counts.map((x) => [x.stato, x._count._all]));
    res.json({
      reparto,
      batches: [...groups.values()],
      conteggi: { coda: (c.INVIATO || 0) + (c.IN_PREPARAZIONE || 0), pronti: c.PRONTO || 0 },
    });
  },
);

module.exports = router;
