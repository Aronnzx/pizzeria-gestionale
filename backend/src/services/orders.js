const prisma = require('../lib/prisma');
const { HttpError, money } = require('../lib/http');
const { getSettings } = require('./settings');

const orderInclude = {
  table: true,
  user: { select: { id: true, nome: true } },
  customer: { select: { id: true, nome: true } },
  items: { include: { product: { select: { id: true, nome: true, immagine: true } } }, orderBy: [{ inviatoIl: 'asc' }, { id: 'asc' }] },
};

/** Totale: piatti non annullati (al prezzo dell'ordine) + coperto a persona. */
function computeTotals(order, copertoUnit) {
  const piatti = order.items
    .filter((i) => i.stato !== 'ANNULLATO')
    .reduce((s, i) => s + i.quantita * Number(i.prezzoUnitario), 0);
  const coperto = order.coperti * Number(copertoUnit);
  return { piatti: money(piatti), coperto: money(coperto), copertoUnitario: Number(copertoUnit), totale: money(piatti + coperto) };
}

async function loadOrder(id, client = prisma) {
  const order = await client.order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw new HttpError(404, 'Comanda non trovata');
  return order;
}

async function withTotals(order) {
  const s = await getSettings();
  return { ...order, conto: computeTotals(order, s.coperto) };
}

function assertOpen(order) {
  if (order.stato !== 'APERTO') throw new HttpError(409, 'Il conto di questo tavolo è già stato chiuso');
}

/** Apre il tavolo: l'update condizionale evita che due camerieri aprano lo stesso tavolo insieme. */
async function openTable(tableId, coperti, userId) {
  const id = await prisma.$transaction(async (tx) => {
    const table = await tx.table.findUnique({ where: { id: tableId } });
    if (!table) throw new HttpError(404, 'Tavolo non trovato');
    const r = await tx.table.updateMany({
      where: { id: tableId, stato: 'LIBERO' },
      data: { stato: 'OCCUPATO', riservatoAlle: null, riservatoNome: '', riservatoIl: null }, // il cliente prenotato si è seduto
    });
    if (r.count === 0) throw new HttpError(409, `Il tavolo ${table.numero} è già aperto`);
    const order = await tx.order.create({ data: { tableId, userId, coperti } });
    return order.id;
  });
  return withTotals(await loadOrder(id));
}

/** Aggiunge piatti alla comanda e li manda in cucina. `daCliente`: inviati dal telefono del cliente. */
async function addItems(orderId, items, { daCliente = false } = {}) {
  const order = await loadOrder(orderId);
  assertOpen(order);
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await prisma.product.findMany({ where: { id: { in: ids } } });
  const byId = new Map(products.map((p) => [p.id, p]));
  for (const id of ids) {
    const p = byId.get(id);
    if (!p) throw new HttpError(400, 'Uno dei prodotti non esiste più');
    if (!p.disponibile) throw new HttpError(409, `${p.nome} è esaurito`);
  }
  const now = new Date();
  await prisma.$transaction([
    prisma.orderItem.createMany({
      data: items.map((i) => {
        const p = byId.get(i.productId);
        return {
          orderId,
          productId: p.id,
          quantita: i.quantita,
          note: i.note || '',
          prezzoUnitario: p.prezzo,
          reparto: p.reparto,
          inviatoIl: now,
          daCliente,
        };
      }),
    }),
    // se il tavolo aveva chiesto il conto e ordina ancora, torna occupato
    prisma.table.update({ where: { id: order.tableId }, data: { stato: 'OCCUPATO' } }),
  ]);
  return withTotals(await loadOrder(orderId));
}

// Passaggi di stato consentiti in cucina (ANNULLATO è a parte: solo titolare)
const NEXT = {
  INVIATO: ['IN_PREPARAZIONE', 'PRONTO'],
  IN_PREPARAZIONE: ['PRONTO', 'INVIATO'],
  PRONTO: ['SERVITO', 'IN_PREPARAZIONE'],
  SERVITO: ['PRONTO'],
  ANNULLATO: [],
};

// Pizzeria e cucina lavorano solo sui piatti del proprio reparto e non li segnano "serviti"
const REPARTO_DEL_RUOLO = { PIZZERIA: 'FORNO', CUCINA: 'CUCINA' };
const STATI_PRODUZIONE = ['INVIATO', 'IN_PREPARAZIONE', 'PRONTO'];

async function updateItemsStatus(ids, stato, user) {
  if (stato === 'ANNULLATO' && user.ruolo !== 'OWNER') {
    throw new HttpError(403, 'Solo il titolare può annullare un piatto già inviato');
  }
  const rep = REPARTO_DEL_RUOLO[user.ruolo];
  if (rep && !STATI_PRODUZIONE.includes(stato)) {
    throw new HttpError(403, 'Dal tuo reparto puoi solo preparare i piatti e segnarli pronti');
  }
  const items = await prisma.orderItem.findMany({
    where: { id: { in: ids } },
    include: { order: { include: { table: true } }, product: { select: { nome: true } } },
  });
  if (items.length !== new Set(ids).size) throw new HttpError(404, 'Piatto non trovato');
  for (const it of items) {
    assertOpen(it.order);
    if (rep && it.reparto !== rep) throw new HttpError(403, `${it.product.nome} non è del tuo reparto`);
    if (rep && !STATI_PRODUZIONE.includes(it.stato)) throw new HttpError(403, `${it.product.nome} è già stato servito`);
    if (it.stato === stato) continue;
    const ok = stato === 'ANNULLATO' ? it.stato !== 'ANNULLATO' : NEXT[it.stato].includes(stato);
    if (!ok) throw new HttpError(409, `Non si può passare da ${it.stato} a ${stato}`);
  }
  await prisma.orderItem.updateMany({ where: { id: { in: ids } }, data: { stato } });

  // Avviso "pronto" alla sala, uno per tavolo
  if (stato === 'PRONTO') {
    const byTable = new Map();
    for (const it of items) {
      const n = it.order.table.numero;
      if (!byTable.has(n)) byTable.set(n, []);
      byTable.get(n).push(`${it.quantita} × ${it.product.nome}`);
    }
    await prisma.notification.createMany({
      data: [...byTable].map(([n, list]) => ({ reparto: 'SALA', messaggio: `Tavolo ${n}: pronto ${list.join(', ')}` })),
    });
  }
  return prisma.orderItem.findMany({ where: { id: { in: ids } }, include: { product: { select: { id: true, nome: true } } } });
}

async function setCoperti(orderId, coperti) {
  const order = await loadOrder(orderId);
  assertOpen(order);
  await prisma.order.update({ where: { id: orderId }, data: { coperti } });
  return withTotals(await loadOrder(orderId));
}

async function requestBill(orderId) {
  const order = await loadOrder(orderId);
  assertOpen(order);
  await prisma.table.update({ where: { id: order.tableId }, data: { stato: 'CONTO' } });
  return withTotals(await loadOrder(orderId));
}

/** Collega (o scollega con null) un cliente abituale alla comanda aperta. */
async function setCustomer(orderId, customerId) {
  const order = await loadOrder(orderId);
  assertOpen(order);
  if (customerId !== null) {
    const c = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!c) throw new HttpError(404, 'Cliente non trovato');
    const other = await prisma.order.findFirst({
      where: { customerId, stato: 'APERTO', id: { not: orderId } },
      include: { table: { select: { numero: true } } },
    });
    if (other) throw new HttpError(409, `${c.nome} è già collegato al tavolo ${other.table.numero}`);
  }
  await prisma.order.update({ where: { id: orderId }, data: { customerId } });
  return withTotals(await loadOrder(orderId));
}

/** Chiude il conto: salva totale e pagamento, libera il tavolo. */
async function closeOrder(orderId, pagamento) {
  const s = await getSettings();
  const id = await prisma.$transaction(async (tx) => {
    const order = await loadOrder(orderId, tx);
    assertOpen(order);
    const t = computeTotals(order, s.coperto);
    // update condizionale: se due casse chiudono lo stesso conto insieme, solo una ci riesce
    const r = await tx.order.updateMany({
      where: { id: orderId, stato: 'APERTO' },
      data: { stato: 'CHIUSO', totale: t.totale, pagamento, chiusoIl: new Date() },
    });
    if (r.count === 0) throw new HttpError(409, 'Il conto di questo tavolo è già stato chiuso');
    await tx.table.update({ where: { id: order.tableId }, data: { stato: 'LIBERO' } });
    return order.id;
  });
  const closed = await withTotals(await loadOrder(id));
  // Pizza Personality: traguardi e abitudini nuove del cliente (si festeggiano una volta sola)
  const eventi = closed.customerId ? await require('./personality').recordEvents(closed.customerId) : [];
  return { ...closed, eventi };
}

/** Annulla l'apertura di un tavolo rimasto senza piatti (aperto per errore). */
async function discardEmpty(orderId) {
  const order = await loadOrder(orderId);
  assertOpen(order);
  if (order.items.length) throw new HttpError(409, 'La comanda ha già dei piatti: chiudi il conto');
  await prisma.$transaction([
    prisma.order.delete({ where: { id: orderId } }),
    prisma.table.update({ where: { id: order.tableId }, data: { stato: 'LIBERO' } }),
  ]);
}

module.exports = {
  orderInclude,
  computeTotals,
  loadOrder,
  withTotals,
  openTable,
  addItems,
  updateItemsStatus,
  setCoperti,
  requestBill,
  closeOrder,
  setCustomer,
  discardEmpty,
};
