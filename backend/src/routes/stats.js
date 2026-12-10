const router = require('express').Router();
const prisma = require('../lib/prisma');
const { startOfDay, money } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');
const { getSettings } = require('../services/settings');

router.use(auth, requireRole(...RUOLI.SERVIZIO));

const DAY = 24 * 60 * 60 * 1000;
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const pct = (oggi, ieri) => (ieri > 0 ? Math.round(((oggi - ieri) / ieri) * 100) : null);

/**
 * Piatti più ordinati da `since` (esclusi gli annullati), con foto e prezzo.
 * `soloChiusi`: solo i conti chiusi da `since`, gli stessi su cui si calcola l'incasso del report.
 */
async function topProducts(since, take, { soloChiusi = false } = {}) {
  const top = await prisma.orderItem.groupBy({
    by: ['productId'],
    where: soloChiusi
      ? { stato: { not: 'ANNULLATO' }, order: { stato: 'CHIUSO', chiusoIl: { gte: since } } }
      : { inviatoIl: { gte: since }, stato: { not: 'ANNULLATO' } },
    _sum: { quantita: true },
    orderBy: { _sum: { quantita: 'desc' } },
    take,
  });
  const products = await prisma.product.findMany({
    where: { id: { in: top.map((t) => t.productId) } },
    select: { id: true, nome: true, immagine: true, prezzo: true },
  });
  const byId = new Map(products.map((p) => [p.id, p]));
  return top.map((t) => ({
    productId: t.productId,
    nome: byId.get(t.productId)?.nome || '—',
    immagine: byId.get(t.productId)?.immagine || '',
    prezzo: Number(byId.get(t.productId)?.prezzo || 0),
    quantita: t._sum.quantita,
  }));
}

// GET /stats/live: dashboard operativa (titolare, cassa e sala; senza incassi)
router.get('/live', async (req, res) => {
  const now = new Date();
  const start = startOfDay(now);
  const startIeri = new Date(start.getTime() - DAY);
  const [oggi, ieri, open, tables] = await Promise.all([
    prisma.order.aggregate({ where: { apertoIl: { gte: start } }, _sum: { coperti: true } }),
    prisma.order.aggregate({ where: { apertoIl: { gte: startIeri, lte: new Date(now.getTime() - DAY) } }, _sum: { coperti: true } }),
    prisma.order.findMany({ where: { stato: 'APERTO' }, include: { items: { select: { stato: true, quantita: true } } } }),
    prisma.table.groupBy({ by: ['stato'], _count: { _all: true } }),
  ]);
  const items = open.flatMap((o) => o.items);
  const q = (st) => items.filter((i) => st.includes(i.stato)).reduce((s, i) => s + i.quantita, 0);
  let top = await topProducts(start, 4);
  if (top.length < 4) top = [...top, ...(await topProducts(new Date(start.getTime() - 7 * DAY), 8))]
    .filter((p, i, arr) => arr.findIndex((x) => x.productId === p.productId) === i)
    .slice(0, 4);
  const tCount = Object.fromEntries(tables.map((t) => [t.stato, t._count._all]));
  res.json({
    coperti: { oggi: oggi._sum.coperti || 0, ieri: ieri._sum.coperti || 0, variazione: pct(oggi._sum.coperti || 0, ieri._sum.coperti || 0) },
    comandeAttive: open.length,
    inCucina: q(['INVIATO', 'IN_PREPARAZIONE']),
    inPreparazione: q(['IN_PREPARAZIONE']),
    pronti: q(['PRONTO']),
    tavoli: { liberi: tCount.LIBERO || 0, occupati: tCount.OCCUPATO || 0, conto: tCount.CONTO || 0 },
    topMenu: top,
  });
});

// GET /stats/today: incassi e report (solo titolare)
router.get('/today', requireRole('OWNER'), async (req, res) => {
  const now = new Date();
  const start = startOfDay(now);
  const weekStart = new Date(start);
  weekStart.setDate(weekStart.getDate() - 6);
  const startIeri = new Date(start.getTime() - DAY);

  const [closed, top, tables, openOrders, settings, ieriAgg] = await Promise.all([
    prisma.order.findMany({
      where: { stato: 'CHIUSO', chiusoIl: { gte: weekStart } },
      select: { totale: true, coperti: true, chiusoIl: true, pagamento: true },
    }),
    topProducts(start, 5, { soloChiusi: true }),
    prisma.table.groupBy({ by: ['stato'], _count: { _all: true } }),
    prisma.order.findMany({ where: { stato: 'APERTO' }, include: { items: true } }),
    getSettings(),
    // ieri alla stessa ora, per il confronto
    prisma.order.aggregate({
      where: { stato: 'CHIUSO', chiusoIl: { gte: startIeri, lte: new Date(now.getTime() - DAY) } },
      _sum: { totale: true },
    }),
  ]);

  const today = closed.filter((o) => o.chiusoIl >= start);
  const incasso = money(today.reduce((s, o) => s + Number(o.totale), 0));
  const conti = today.length;
  const incassoIeri = money(Number(ieriAgg._sum.totale || 0));

  const perDay = new Map();
  for (const o of closed) {
    const k = dayKey(o.chiusoIl);
    perDay.set(k, (perDay.get(k) || 0) + Number(o.totale));
  }
  const settimana = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(start);
    d.setDate(d.getDate() - i);
    settimana.push({ data: dayKey(d), giorno: (d.getDay() + 6) % 7, incasso: money(perDay.get(dayKey(d)) || 0) });
  }

  const live = openOrders.flatMap((o) => o.items).filter((i) => i.stato !== 'ANNULLATO');
  const tCount = Object.fromEntries(tables.map((t) => [t.stato, t._count._all]));
  const daIncassare = openOrders.reduce(
    (s, o) =>
      s +
      o.items.filter((i) => i.stato !== 'ANNULLATO').reduce((a, i) => a + i.quantita * Number(i.prezzoUnitario), 0) +
      o.coperti * Number(settings.coperto),
    0,
  );

  res.json({
    oggi: {
      incasso,
      incassoIeri,
      variazione: pct(incasso, incassoIeri),
      conti,
      coperti: today.reduce((s, o) => s + o.coperti, 0),
      scontrinoMedio: conti ? money(incasso / conti) : 0,
      contanti: money(today.filter((o) => o.pagamento === 'CONTANTI').reduce((s, o) => s + Number(o.totale), 0)),
      carta: money(today.filter((o) => o.pagamento === 'CARTA').reduce((s, o) => s + Number(o.totale), 0)),
    },
    piattiTop: top,
    settimana,
    adesso: {
      tavoliTotali: Object.values(tCount).reduce((a, b) => a + b, 0),
      tavoliOccupati: (tCount.OCCUPATO || 0) + (tCount.CONTO || 0),
      tavoliAlConto: tCount.CONTO || 0,
      piattiInCoda: live.filter((i) => ['INVIATO', 'IN_PREPARAZIONE'].includes(i.stato)).reduce((s, i) => s + i.quantita, 0),
      daIncassare: money(daIncassare),
    },
  });
});

module.exports = router;
