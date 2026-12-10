/**
 * Pizza Personality: profilo dei clienti abituali calcolato dai conti chiusi.
 *
 * Regole (semplici e spiegabili al personale):
 * - visita valida = un conto chiuso collegato al cliente;
 * - abitudine = un piatto ordinato in almeno 3 visite e in almeno metà delle visite;
 * - "olive" = piatti con olive (nome, ingredienti o nota) in almeno 3 visite e metà delle visite;
 * - esploratore = almeno 8 piatti diversi (bevande escluse) in almeno 3 visite;
 * - traguardi = 5 e 10 visite.
 * Gli eventi (traguardi e abitudini nuove) si salvano una volta sola: la festa si vede una volta.
 */
const prisma = require('../lib/prisma');
const { HttpError } = require('../lib/http');

const MIN_VISITE_ABITUDINE = 3;
const QUOTA_ABITUDINE = 0.5;
const MIN_PIATTI_ESPLORATORE = 8;
const TRAGUARDI = [5, 10];

// chiavi degli avatar (immagini in frontend/public/img/personality)
const AVATAR = {
  'nuovo-esploratore': 'Nuovo esploratore',
  'capitano-diavola': 'Capitano Diavola',
  're-margherita': 'Re della Margherita',
  'maestro-olive': 'Maestro delle olive',
  'esploratore-menu': 'Esploratore del menu',
  'amico-forno': 'Amico del forno',
  'leggenda-pizzeria': 'Leggenda della pizzeria',
};

// ritratti personalizzati inclusi nell'app (frontend/public/img/personality/ritratti/<chiave>-256.webp)
const RITRATTI = { sara: 'Sara' };

const hasOlive = (item) => /oliv/i.test(`${item.product.nome} ${item.product.descrizione} ${item.note}`);

// ordini chiusi del cliente, con i piatti non annullati
const visitInclude = {
  table: { select: { numero: true } },
  items: {
    where: { stato: { not: 'ANNULLATO' } },
    select: {
      productId: true,
      quantita: true,
      note: true,
      product: { select: { id: true, nome: true, descrizione: true, immagine: true, reparto: true, disponibile: true } },
    },
  },
};

/** Calcola abitudini, titoli e avatar da cliente + visite (ordini chiusi, dal più recente). */
function computeProfile(customer, visits) {
  const visite = visits.length;
  const perPiatto = new Map(); // productId -> { product, visite, quantita }
  let conOlive = 0;
  for (const v of visits) {
    const seen = new Set();
    if (v.items.some(hasOlive)) conOlive++;
    for (const it of v.items) {
      const cur = perPiatto.get(it.productId) || { product: it.product, visite: 0, quantita: 0 };
      cur.quantita += it.quantita;
      if (!seen.has(it.productId)) cur.visite++;
      seen.add(it.productId);
      perPiatto.set(it.productId, cur);
    }
  }
  const soglia = (n) => n >= MIN_VISITE_ABITUDINE && n >= visite * QUOTA_ABITUDINE;
  const abitudini = [...perPiatto.values()]
    .filter((p) => soglia(p.visite))
    .sort((a, b) => (a.product.reparto === 'BAR') - (b.product.reparto === 'BAR') || b.visite - a.visite || b.quantita - a.quantita)
    .map((p) => ({
      productId: p.product.id,
      nome: p.product.nome,
      immagine: p.product.immagine,
      disponibile: p.product.disponibile,
      reparto: p.product.reparto,
      visite: p.visite,
      // quante ne prende di solito a visita (arrotondato)
      quantitaTipica: Math.max(1, Math.round(p.quantita / p.visite)),
      evidenza: `${p.visite} visite su ${visite}`,
    }));
  const olive = soglia(conOlive) ? { visite: conOlive, evidenza: `olive in ${conOlive} visite su ${visite}` } : null;
  const piattiProvati = [...perPiatto.values()].filter((p) => p.product.reparto !== 'BAR').length;

  // titoli guadagnati, con il motivo (testo leggibile, niente giudizi)
  const titoli = [{ key: 'nuovo-esploratore', motivo: 'Profilo creato' }];
  const habit = (re) => abitudini.find((a) => re.test(a.nome));
  if (visite >= 5) titoli.push({ key: 'amico-forno', motivo: `${visite} visite (traguardo 5)` });
  if (visite >= 3 && piattiProvati >= MIN_PIATTI_ESPLORATORE) titoli.push({ key: 'esploratore-menu', motivo: `${piattiProvati} piatti diversi provati` });
  if (olive) titoli.push({ key: 'maestro-olive', motivo: olive.evidenza, forza: olive.visite / visite });
  const marg = habit(/^margherita$/i);
  if (marg) titoli.push({ key: 're-margherita', motivo: `Margherita in ${marg.evidenza}`, forza: marg.visite / visite });
  const diav = habit(/diavola/i);
  if (diav) titoli.push({ key: 'capitano-diavola', motivo: `Diavola in ${diav.evidenza}`, forza: diav.visite / visite });
  if (visite >= 10) titoli.push({ key: 'leggenda-pizzeria', motivo: `${visite} visite (traguardo 10)` });

  // avatar automatico: leggenda > abitudine più forte > esploratore > amico del forno > base
  const has = (k) => titoli.find((t) => t.key === k);
  const abit = titoli.filter((t) => t.forza).sort((a, b) => b.forza - a.forza)[0];
  const auto = has('leggenda-pizzeria')?.key || abit?.key || has('esploratore-menu')?.key || has('amico-forno')?.key || 'nuovo-esploratore';
  // ritratto personale > avatar scelto a mano > automatico ("ritratto" a mano = torna al ritratto)
  const ritratto = customer.ritratto && RITRATTI[customer.ritratto] ? `ritratto-${customer.ritratto}` : null;
  let avatar = auto;
  if (customer.avatar && AVATAR[customer.avatar]) avatar = customer.avatar;
  else if (ritratto) avatar = ritratto;

  const ultima = visits[0];
  return {
    visite,
    ultimaVisita: ultima?.chiusoIl || null,
    piattiProvati,
    abitudini,
    olive,
    titoli: titoli.map(({ key, motivo }) => ({ key, titolo: AVATAR[key], motivo })),
    avatar,
    avatarAuto: auto,
    titolo: customer.titoloPersonale || AVATAR[avatar] || AVATAR[auto],
    titoloAuto: AVATAR[auto],
    // "l'ultima volta": per proporre il solito anche prima che diventi un'abitudine
    ultimaVolta: ultima
      ? ultima.items.map((i) => ({ productId: i.productId, nome: i.product.nome, quantita: i.quantita, disponibile: i.product.disponibile }))
      : [],
  };
}

function loadVisits(customerId, client = prisma) {
  return client.order.findMany({
    where: { customerId, stato: 'CHIUSO' },
    include: visitInclude,
    orderBy: { chiusoIl: 'desc' },
  });
}

async function getCustomer(id, client = prisma) {
  const c = await client.customer.findUnique({ where: { id } });
  if (!c) throw new HttpError(404, 'Cliente non trovato');
  return c;
}

/** Scheda completa del cliente. */
async function profile(id) {
  const customer = await getCustomer(id);
  const visits = await loadVisits(id);
  const p = computeProfile(customer, visits);
  const [eventi, aperto] = await Promise.all([
    prisma.customerEvent.findMany({ where: { customerId: id }, orderBy: { creatoIl: 'desc' } }),
    prisma.order.findFirst({ where: { customerId: id, stato: 'APERTO' }, select: { id: true, tableId: true, table: { select: { numero: true } } } }),
  ]);
  return {
    ...customer,
    ...p,
    eventi,
    aperto: aperto ? { orderId: aperto.id, tableId: aperto.tableId, tavolo: aperto.table.numero } : null,
    storico: visits.slice(0, 20).map((v) => ({
      id: v.id,
      chiusoIl: v.chiusoIl,
      tavolo: v.table.numero,
      coperti: v.coperti,
      piatti: v.items.map((i) => `${i.quantita} × ${i.product.nome}${i.note ? ` · “${i.note}”` : ''}`),
    })),
  };
}

/** Elenco clienti con un riassunto per ciascuno (avatar, visite, abitudini principali). */
async function list(q) {
  // un numero (anche con spazi o +) si cerca nel telefono ignorando gli spazi, il resto nel nome
  const cifre = q && /^[+\d\s]+$/.test(q) ? q.replace(/\D/g, '') : '';
  const where = q && !cifre ? { nome: { contains: q, mode: 'insensitive' } } : cifre ? { telefono: { not: '' } } : {};
  const customers = await prisma.customer.findMany({
    where,
    include: {
      orders: { where: { stato: { in: ['CHIUSO', 'APERTO'] } }, include: visitInclude, orderBy: { chiusoIl: 'desc' } },
    },
    orderBy: { nome: 'asc' },
    take: 300,
  });
  return customers
    .filter((c) => !cifre || c.telefono.replace(/\D/g, '').includes(cifre))
    .map(({ orders, ...c }) => {
      const closed = orders.filter((o) => o.stato === 'CHIUSO');
      const open = orders.find((o) => o.stato === 'APERTO');
      const p = computeProfile(c, closed);
      return {
        id: c.id,
        nome: c.nome,
        telefono: c.telefono,
        avatar: p.avatar,
        titolo: p.titolo,
        preferito: c.preferito,
        visite: p.visite,
        ultimaVisita: p.ultimaVisita,
        abitudini: [...p.abitudini.map((a) => a.nome), ...(p.olive ? ['Olive'] : [])].slice(0, 3),
        tavolo: open ? open.table.numero : null,
        // ha un account e ordina da solo dal tavolo con il QR
        account: c.userId !== null,
      };
    })
    .sort((a, b) => (b.tavolo !== null) - (a.tavolo !== null) || new Date(b.ultimaVisita || 0) - new Date(a.ultimaVisita || 0) || a.nome.localeCompare(b.nome));
}

/**
 * Dopo la chiusura di un conto: salva traguardi e abitudini nuove.
 * Restituisce solo gli eventi appena creati (quelli da festeggiare).
 * Con `seen` (dati demo) gli eventi nascono già visti.
 */
async function recordEvents(customerId, { seen = false } = {}) {
  const customer = await getCustomer(customerId);
  const visits = await loadVisits(customerId);
  const p = computeProfile(customer, visits);
  // data dell'evento = la visita in cui la soglia è stata superata (per i dati demo, nel passato)
  const asc = [...visits].reverse();
  const firstReached = (test) => {
    let n = 0;
    for (const [k, v] of asc.entries()) {
      if (v.items.some(test)) n++;
      if (n >= MIN_VISITE_ABITUDINE && n >= (k + 1) * QUOTA_ABITUDINE) return v.chiusoIl;
    }
    return asc.at(-1)?.chiusoIl || new Date();
  };
  const wanted = [];
  for (const n of TRAGUARDI) {
    if (p.visite >= n) wanted.push({ tipo: 'TRAGUARDO', chiave: String(n), titolo: `${n} visite`, creatoIl: asc[n - 1].chiusoIl });
  }
  for (const a of p.abitudini) {
    wanted.push({ tipo: 'ABITUDINE', chiave: String(a.productId), titolo: a.nome, creatoIl: firstReached((i) => i.productId === a.productId) });
  }
  if (p.olive) wanted.push({ tipo: 'ABITUDINE', chiave: 'olive', titolo: 'Olive', creatoIl: firstReached(hasOlive) });
  if (!wanted.length) return [];
  const existing = await prisma.customerEvent.findMany({ where: { customerId }, select: { tipo: true, chiave: true } });
  const known = new Set(existing.map((e) => `${e.tipo}:${e.chiave}`));
  const fresh = wanted.filter((w) => !known.has(`${w.tipo}:${w.chiave}`));
  if (!fresh.length) return [];
  await prisma.customerEvent.createMany({
    data: fresh.map((w) => ({ ...w, customerId, vistoIl: seen ? w.creatoIl : null })),
    skipDuplicates: true, // due chiusure in contemporanea non creano doppioni
  });
  return prisma.customerEvent.findMany({
    where: { customerId, OR: fresh.map(({ tipo, chiave }) => ({ tipo, chiave })) },
    orderBy: { id: 'asc' },
  });
}

module.exports = { AVATAR, RITRATTI, computeProfile, profile, list, recordEvents, getCustomer };
