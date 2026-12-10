/**
 * Dati demo: menu completo con foto, 20 tavoli (sala principale + dehor), 1 titolare, 5 dipendenti
 * (cassa, sala, pizzeria, cucina, bar), 1 cliente con account,
 * turni della settimana, magazzino, una settimana di conti chiusi e qualche tavolo aperto.
 *
 *   npm run db:seed              database vuoto → carica tutto; database già in uso → non fa nulla
 *   node prisma/seed.js --sync   aggiunge i piatti, le foto, i tavoli e il magazzino demo che mancano
 *                                (non cancella e non cambia i prezzi)
 *   SEED_RESET=1 npm run db:seed cancella tutto e ricarica i dati demo
 *
 * Pizza Personality: i clienti demo (con le loro visite passate) si aggiungono anche a un database
 * già in uso, ma una volta sola (impostazione clientiDemo): se il titolare li cancella non tornano.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');

const DEMO_PASSWORD = process.env.SEED_PASSWORD || 'pizzeria2026';
const IMG = (n) => `/img/menu/${n}.jpg`;

const CATEGORIES = [
  ['Pizze', 'FORNO'],
  ['Calzoni e focacce', 'FORNO'],
  ['Antipasti', 'CUCINA'],
  ['Fritti', 'CUCINA'],
  ['Primi', 'CUCINA'],
  ['Secondi', 'CUCINA'],
  ['Dolci', 'CUCINA'],
  ['Bevande', 'BAR'],
];

// [categoria, nome, descrizione, prezzo, foto, disponibile]
const MENU = [
  ['Pizze', 'Margherita', 'Pomodoro, fior di latte, basilico', 7.5, 'margherita'],
  ['Pizze', 'Marinara', 'Pomodoro, aglio, origano, olio EVO', 6, 'marinara'],
  ['Pizze', 'Bufalina', 'Pomodoro, mozzarella di bufala, basilico', 11, 'bufalina'],
  ['Pizze', 'Diavola', 'Pomodoro, fior di latte, salame piccante', 9.5, 'diavola'],
  ['Pizze', 'Capricciosa', 'Pomodoro, fior di latte, cotto, funghi, carciofi, olive', 10, 'capricciosa'],
  ['Pizze', 'Quattro Formaggi', 'Fior di latte, gorgonzola, fontina, parmigiano', 10.5, 'quattro-formaggi'],
  ['Pizze', 'Prosciutto e funghi', 'Pomodoro, fior di latte, prosciutto cotto, funghi', 9.5, 'prosciutto-funghi'],
  ['Pizze', 'Ortolana', 'Pomodoro, fior di latte, melanzane, zucchine, peperoni grigliati', 9.5, 'ortolana'],
  ['Pizze', 'Prosciutto', 'Pomodoro, fior di latte, prosciutto cotto', 8.5, 'prosciutto'],
  ['Pizze', 'Napoli', 'Pomodoro, fior di latte, acciughe, capperi, origano', 8.5, 'napoli'],
  ['Pizze', 'Tonno e cipolla', 'Pomodoro, fior di latte, tonno, cipolla rossa', 9.5, 'tonno-cipolla'],
  ['Pizze', 'Salsiccia e friarielli', 'Fior di latte, salsiccia, friarielli', 10.5, 'salsiccia-friarielli'],
  ['Pizze', 'Quattro stagioni', 'Pomodoro, fior di latte, cotto, carciofi, funghi, olive', 10.5, 'quattro-stagioni'],
  ['Pizze', 'Funghi', 'Pomodoro, fior di latte, funghi champignon', 8.5, 'funghi'],
  ['Pizze', 'Crudo e gorgonzola', 'Pomodoro, fior di latte, gorgonzola, prosciutto crudo', 11, 'crudo-gorgonzola'],
  ['Pizze', 'Crudo, rucola e grana', 'Pomodoro, fior di latte, crudo, rucola, scaglie di grana', 11.5, 'crudo-rucola'],
  ['Calzoni e focacce', 'Calzone', 'Ricotta, fior di latte, salame', 9.5, 'calzone'],
  ['Calzoni e focacce', 'Focaccia al rosmarino', 'Olio EVO, sale grosso, rosmarino', 5, 'focaccia'],
  ['Antipasti', 'Tagliere misto', 'Crudo, salame, formaggi, olive', 14, 'tagliere'],
  ['Antipasti', 'Bruschetta', 'Pomodorini, basilico, aglio', 4.5, 'bruschetta'],
  ['Antipasti', 'Caprese', 'Pomodoro, mozzarella, basilico, origano', 8.5, 'caprese'],
  ['Antipasti', 'Insalata rucola e grana', 'Rucola, scaglie di grana, olio EVO', 8, 'insalata-rucola'],
  ['Fritti', 'Supplì', 'Riso al pomodoro, mozzarella filante', 2.5, 'suppli'],
  ['Fritti', 'Arancini', 'Riso, ragù e piselli', 3, 'arancini'],
  ['Fritti', 'Patatine fritte', 'Porzione grande', 4, 'patatine'],
  ['Fritti', 'Frittura di calamari', 'Anelli e ciuffi di calamaro', 12, 'frittura-calamari'],
  ['Fritti', 'Frittatina di pasta', 'Bucatini, besciamella, piselli', 3.5, '', false],
  ['Primi', 'Spaghetti alla carbonara', 'Guanciale, uovo, pecorino, pepe', 11, 'carbonara'],
  ['Primi', 'Spaghetti al pomodoro', 'Pomodoro fresco, basilico, parmigiano', 9, 'spaghetti-pomodoro'],
  ['Primi', 'Gnocchi alla sorrentina', 'Pomodoro, fior di latte, basilico', 10, 'gnocchi-sorrentina'],
  ['Primi', 'Lasagne al forno', 'Ragù, besciamella, parmigiano', 11, 'lasagne'],
  ['Primi', "Penne all'arrabbiata", 'Pomodoro, aglio, peperoncino, prezzemolo', 9, ''],
  ['Primi', 'Spaghetti alle vongole', 'Vongole veraci, aglio, olio EVO, prezzemolo', 14, ''],
  ['Primi', 'Paccheri al ragù napoletano', 'Ragù cotto a lungo, basilico, parmigiano', 12, ''],
  ['Primi', 'Risotto ai funghi porcini', 'Carnaroli, porcini, burro, parmigiano', 13, ''],
  ['Primi', 'Linguine al pesto genovese', 'Basilico, pinoli, parmigiano, pecorino', 10.5, ''],
  ['Primi', 'Tagliatelle al ragù bolognese', "Pasta all'uovo, ragù di manzo e maiale", 11.5, ''],
  ['Secondi', 'Pollo alla griglia', 'Petto di pollo con verdure grigliate', 13, 'pollo-griglia'],
  ['Secondi', 'Tagliata di manzo', 'Controfiletto alla griglia, rosmarino', 18, 'tagliata'],
  ['Dolci', 'Tiramisù', 'Fatto in casa', 5, 'tiramisu'],
  ['Dolci', 'Panna cotta', 'Con frutti di bosco', 4.5, 'panna-cotta'],
  ['Dolci', 'Tortino al cioccolato', 'Cuore caldo fondente', 6, 'tortino-cioccolato'],
  ['Dolci', 'Cannolo siciliano', 'Ricotta di pecora, gocce di cioccolato, scorza d\'arancia', 4.5, ''],
  ['Dolci', 'Babà al rum', 'Con panna montata', 5, ''],
  ['Dolci', 'Sfogliatella riccia', 'Ricotta, semola, canditi', 3.5, ''],
  ['Dolci', 'Torta caprese', 'Mandorle e cioccolato fondente, senza farina', 5.5, ''],
  ['Dolci', 'Pastiera napoletana', 'Grano, ricotta, fiori d\'arancio', 5, ''],
  ['Dolci', 'Gelato artigianale', 'Due gusti a scelta', 4.5, ''],
  ['Dolci', 'Delizia al limone', 'Pan di Spagna, crema al limone di Sorrento', 5.5, ''],
  ['Bevande', 'Acqua 0,75 l', 'Naturale o frizzante', 2.5, 'acqua'],
  ['Bevande', 'Coca-Cola 33 cl', 'In vetro', 3, 'coca-cola'],
  ['Bevande', 'Birra alla spina 0,4 l', 'Bionda', 5, 'birra'],
  ['Bevande', 'Calice di vino rosso', 'Aglianico', 5, 'vino-rosso'],
  ['Bevande', 'Caffè espresso', 'Miscela arabica', 1.5, 'caffe'],
  ['Bevande', 'Aranciata 33 cl', 'In vetro', 3, ''],
  ['Bevande', 'Tè freddo al limone 33 cl', 'In vetro', 3, ''],
  ['Bevande', 'Birra artigianale 0,5 l', 'Bottiglia, ambrata', 6.5, ''],
  ['Bevande', 'Calice di vino bianco', 'Falanghina', 5, ''],
  ['Bevande', 'Limoncello', 'Della casa, ghiacciato', 3.5, ''],
];

// [numero, posti, zona]
const TABLES = [
  ...[2, 4, 2, 4, 4, 6, 6, 4, 4, 4, 4, 4, 6, 4, 8].map((p, i) => [i + 1, p, 'Sala principale']),
  ...[4, 4, 2, 6, 4].map((p, i) => [i + 16, p, 'Dehor']),
];

// [nome, categoria, unità, quantità, soglia minima]
const STOCK = [
  ['Farina 00', 'Impasto', 'kg', 45, 20],
  ['Lievito di birra', 'Impasto', 'kg', 1.2, 0.5],
  ['Pomodoro pelato', 'Pomodoro e verdure', 'kg', 30, 15],
  ['Basilico', 'Pomodoro e verdure', 'mazzi', 6, 4],
  ['Funghi champignon', 'Pomodoro e verdure', 'kg', 4, 3],
  ['Rucola', 'Pomodoro e verdure', 'kg', 1, 1.5],
  ['Fior di latte', 'Latticini', 'kg', 8, 10],
  ['Mozzarella di bufala', 'Latticini', 'kg', 2.5, 3],
  ['Gorgonzola', 'Latticini', 'kg', 1.5, 1],
  ['Mascarpone', 'Latticini', 'kg', 1.5, 1],
  ['Prosciutto cotto', 'Salumi', 'kg', 3, 2],
  ['Prosciutto crudo', 'Salumi', 'kg', 2.5, 2],
  ['Salame piccante', 'Salumi', 'kg', 1.2, 1.5],
  ['Olio EVO', 'Dispensa', 'l', 12, 5],
  ['Caffè in grani', 'Dispensa', 'kg', 3, 1],
  ['Birra (fusto)', 'Bevande', 'l', 60, 30],
  ['Acqua 0,75 l', 'Bevande', 'pz', 48, 24],
  ['Coca-Cola 33 cl', 'Bevande', 'pz', 18, 24],
  ['Vino Aglianico', 'Bevande', 'bottiglie', 10, 6],
];

// Clienti demo di Pizza Personality: [nome, telefono, note, coperti, visite (dalla più vecchia)]
const B = 'Birra alla spina 0,4 l';
const A = 'Acqua 0,75 l';
const C = 'Coca-Cola 33 cl';
const V = 'Calice di vino rosso';
const CLIENTI = [
  ['Giorgio B.', '333 1234567', 'Ama il tavolo vicino alla finestra', 2, [
    ['Margherita', B], ['Margherita', 'Supplì', B], ['Bufalina', B], ['Margherita', B], ['Margherita', 'Supplì', B], ['Diavola', B],
    ['Margherita', B], ['Margherita', 'Tiramisù', B], ['Bufalina', B], ['Margherita', B], ['Margherita', 'Supplì', B],
  ]],
  ['Silvia M.', '347 2345678', '', 2, [['Diavola', C], ['Diavola', 'Patatine fritte', C], ['Diavola', C], ['Diavola', 'Patatine fritte', C]]],
  ['Paolo T.', '', '', 1, [['Margherita', A], ['Margherita', A], ['Margherita', 'Tiramisù', A]]],
  ['Elena C.', '328 3456789', 'Preferisce il dehor', 2, [['Capricciosa', B], ['Quattro stagioni', B], ['Tagliere misto', 'Margherita', B], ['Capricciosa', B]]],
  ['Luca F.', '', '', 1, [
    ['Bufalina', 'Supplì', V], ['Spaghetti alla carbonara', 'Tiramisù', V], ['Ortolana', 'Frittura di calamari', 'Panna cotta', V],
    ['Tagliata di manzo', 'Bruschetta', 'Crudo, rucola e grana', V],
  ]],
  ['Anna R.', '', '', 3, [['Bufalina', 'Bruschetta', A], ['Marinara', 'Supplì', C], ['Bufalina', 'Tiramisù', A], ['Marinara', 'Arancini', V], ['Funghi', 'Supplì', A]]],
  ['Davide L.', '340 4567890', '', 2, [['Prosciutto e funghi', B], ['Prosciutto e funghi', 'Patatine fritte', B]]],
  ['Marta S.', '', '', 2, [['Margherita', A]]],
  // un piatto può avere una nota: ['Margherita', 'nota']
  ['Sara', '', 'Chiede ogni volta la pizza con il sushi sopra. Il pizzaiolo dice di no, lei torna lo stesso: è amore.', 1, [
    [['Margherita', 'Con il sushi sopra: richiesta respinta'], A],
    [['Margherita', 'Allora con il salmone crudo? No.'], A],
    [['Margherita', 'Almeno le bacchette?'], A],
    [['Margherita', 'Wasabi al posto del basilico: il pizzaiolo si è seduto'], A],
  ], { ritratto: 'sara', titoloPersonale: 'Ambasciatrice della Pizza-Sushi', preferito: 'Pizza con il sushi' }],
];

/**
 * Crea i clienti demo con le visite passate (tutte ad almeno 8 giorni fa: i report della settimana non cambiano).
 * Restituisce { nome: cliente }.
 */
async function seedCustomers(prisma, { userId } = {}) {
  const { recordEvents } = require('../src/services/personality');
  const s = await prisma.settings.findUnique({ where: { id: 1 } });
  const coperto = Number(s?.coperto ?? 2);
  const P = Object.fromEntries((await prisma.product.findMany()).map((p) => [p.nome, p]));
  const tables = await prisma.table.findMany({ orderBy: { numero: 'asc' } });
  const waiter = userId || (await prisma.user.findFirst({ orderBy: { id: 'asc' } }))?.id;
  if (!tables.length || !waiter) return {};
  const out = {};
  for (const [ci, [nome, telefono, note, coperti, visite, extra = {}]] of CLIENTI.entries()) {
    const customer = await prisma.customer.create({ data: { nome, telefono, note, consenso: true, ...extra } });
    out[nome] = customer;
    for (const [vi, piatti] of visite.entries()) {
      const items = piatti.map((x) => (Array.isArray(x) ? x : [x, ''])).filter(([n]) => P[n]);
      if (!items.length) continue;
      const day = new Date();
      day.setDate(day.getDate() - 8 - (visite.length - 1 - vi) * 7 - ci);
      day.setHours(20, 0, 0, 0);
      if ((day.getDay() + 6) % 7 === 0) day.setDate(day.getDate() - 1); // lunedì chiuso
      const close = new Date(day.getTime() + 75 * 60000);
      const lines = items.map(([n, nota]) => [P[n], P[n].reparto === 'BAR' ? coperti : n === 'Supplì' ? 2 : P[n].reparto === 'FORNO' ? coperti : 1, nota]);
      const totale = lines.reduce((t, [p, q]) => t + Number(p.prezzo) * q, 0) + coperti * coperto;
      await prisma.order.create({
        data: {
          tableId: tables[(ci * 3 + vi) % tables.length].id,
          userId: waiter,
          customerId: customer.id,
          stato: 'CHIUSO',
          coperti,
          totale,
          pagamento: vi % 2 ? 'CONTANTI' : 'CARTA',
          apertoIl: day,
          chiusoIl: close,
          items: {
            create: lines.map(([p, q, nota]) => ({
              productId: p.id, quantita: q, note: nota, prezzoUnitario: p.prezzo, reparto: p.reparto, stato: 'SERVITO', inviatoIl: day,
            })),
          },
        },
      });
    }
    await recordEvents(customer.id, { seen: true }); // le feste del passato sono già state fatte
  }
  await prisma.settings.update({ where: { id: 1 }, data: { clientiDemo: true } });
  return out;
}

// Codice QR del tavolo 4 nei dati demo: si prova il flusso cliente scrivendo "PIZZA"
const DEMO_TABLE = 4;
const DEMO_CODE = 'PIZZA';

/** Account demo arrivati con le versioni 2 e 3 (cassa, cliente, bar). Non tocca account già esistenti. */
async function seedNewAccounts(prisma, hash) {
  const out = {};
  if (!(await prisma.user.findUnique({ where: { email: 'bar@pizzeria.it' } }))) {
    out.bar = await prisma.user.create({
      data: { nome: 'Paola Ricci', email: 'bar@pizzeria.it', ruolo: 'BAR', mansione: 'Barista', reparto: 'BAR', passwordHash: hash },
    });
  }
  if (!(await prisma.user.findUnique({ where: { email: 'cassa@pizzeria.it' } }))) {
    out.cassa = await prisma.user.create({
      data: { nome: 'Sofia Esposito', email: 'cassa@pizzeria.it', ruolo: 'CASSA', mansione: 'Cassa', reparto: 'SALA', passwordHash: hash },
    });
  }
  if (!(await prisma.user.findUnique({ where: { email: 'cliente@pizzeria.it' } }))) {
    out.cliente = await prisma.user.create({
      data: {
        nome: 'Chiara Neri', email: 'cliente@pizzeria.it', ruolo: 'CLIENTE', mansione: 'Cliente', passwordHash: hash,
        cliente: { create: { nome: 'Chiara N.', consenso: true, note: 'Ordina dal telefono con il QR del tavolo' } },
      },
    });
  }
  return out;
}

/** Codici QR: il tavolo demo ha un codice facile, gli altri uno casuale. */
async function seedTableCodes(prisma) {
  const { ensureTableCodes } = require('../src/services/tables');
  const t = await prisma.table.findUnique({ where: { numero: DEMO_TABLE } });
  const taken = await prisma.table.findUnique({ where: { codice: DEMO_CODE } });
  if (t && !taken) await prisma.table.update({ where: { id: t.id }, data: { codice: DEMO_CODE } });
  await ensureTableCodes(prisma);
}

/**
 * Aggiornamento una tantum di un database demo già in uso (versione 2):
 * piatti nuovi del menù (10 per categoria), account cassa e cliente, codici QR dei tavoli.
 */
async function upgradeDemo(prisma, log) {
  const added = await syncCatalog(prisma);
  const accounts = await seedNewAccounts(prisma, await bcrypt.hash(DEMO_PASSWORD, 10));
  await seedTableCodes(prisma);
  await prisma.settings.update({ where: { id: 1 }, data: { demoVersione: 3 } });
  log(`Dati demo aggiornati: ${added} piatti nuovi, ${Object.keys(accounts).length} account nuovi (cassa, cliente, bar), codici QR dei tavoli.`);
}

// generatore pseudo-casuale ripetibile
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Aggiunge al database categorie, piatti, foto, tavoli e magazzino che mancano. Non cancella nulla. */
async function syncCatalog(prisma) {
  const cat = {};
  for (const [i, [nome]] of CATEGORIES.entries()) {
    cat[nome] = await prisma.category.upsert({ where: { nome }, update: {}, create: { nome, ordine: i + 1 } });
  }
  const repOf = Object.fromEntries(CATEGORIES);
  let added = 0;
  for (const [c, nome, descrizione, prezzo, foto, disponibile = true] of MENU) {
    const immagine = foto ? IMG(foto) : '';
    const existing = await prisma.product.findFirst({ where: { nome } });
    if (!existing) {
      await prisma.product.create({
        data: { nome, descrizione, prezzo, disponibile, immagine, reparto: repOf[c], categoryId: cat[c].id },
      });
      added++;
    } else if (immagine && !existing.immagine.startsWith('/img/menu/') && !existing.immagine.startsWith('https://')) {
      await prisma.product.update({ where: { id: existing.id }, data: { immagine } }); // foto nuove
    }
  }
  for (const [numero, posti, zona] of TABLES) {
    const t = await prisma.table.findUnique({ where: { numero } });
    if (!t) await prisma.table.create({ data: { numero, posti, zona } });
    else if (zona !== 'Sala principale' && t.zona === 'Sala principale' && t.stato === 'LIBERO') {
      await prisma.table.update({ where: { id: t.id }, data: { zona } });
    }
  }
  if ((await prisma.stockItem.count()) === 0) {
    await prisma.stockItem.createMany({
      data: STOCK.map(([nome, categoria, unita, quantita, sogliaMinima]) => ({ nome, categoria, unita, quantita, sogliaMinima })),
    });
  }
  return added;
}

async function seed(prisma, { reset = false, quiet = false, sync = false } = {}) {
  const log = quiet ? () => {} : console.log;
  const users = await prisma.user.count();
  if (users > 0 && !reset) {
    // Non si tocca un database già in uso: altrimenti a ogni riavvio del server
    // ricomparirebbero i piatti o i tavoli che il titolare ha cancellato o rinominato.
    const settings = await prisma.settings.findUnique({ where: { id: 1 } });
    if (settings && !settings.clientiDemo && (await prisma.customer.count()) === 0) {
      const added = await seedCustomers(prisma);
      log(`Pizza Personality: ${Object.keys(added).length} clienti demo aggiunti (una volta sola).`);
    }
    if (settings && settings.demoVersione < 3) await upgradeDemo(prisma, log);
    if (!sync) {
      log('Database già popolato: niente da fare. (npm run seed:sync aggiunge i piatti demo mancanti, SEED_RESET=1 riparte da zero)');
      return;
    }
    const added = await syncCatalog(prisma);
    log(`Menu demo sincronizzato: ${added} piatti aggiunti, foto, tavoli e magazzino aggiornati.`);
    return;
  }

  await prisma.notification.deleteMany();
  await prisma.customerEvent.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.shift.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.table.deleteMany();
  await prisma.user.deleteMany();
  await prisma.settings.deleteMany();
  await prisma.stockItem.deleteMany();

  await prisma.settings.create({
    data: { id: 1, nomeLocale: 'Pizzeria Il Forno', orarioApertura: '18:30', orarioChiusura: '23:30', giornoChiusura: 0, coperto: 2, demoVersione: 3 },
  });
  await syncCatalog(prisma);
  await seedTableCodes(prisma);

  const P = Object.fromEntries((await prisma.product.findMany()).map((p) => [p.nome, p]));
  const tables = await prisma.table.findMany({ orderBy: { numero: 'asc' } });
  const T = (n) => tables.find((t) => t.numero === n);

  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const mk = (nome, email, ruolo, mansione, reparto) =>
    prisma.user.create({ data: { nome, email, ruolo, mansione, reparto, passwordHash: hash } });
  const owner = await mk('Antonio Russo', 'titolare@pizzeria.it', 'OWNER', 'Titolare', 'SALA');
  const luca = await mk('Luca Rossi', 'luca@pizzeria.it', 'PIZZERIA', 'Pizzaiolo', 'FORNO');
  const giulia = await mk('Giulia Bianchi', 'giulia@pizzeria.it', 'CUCINA', 'Aiuto cuoco', 'CUCINA');
  const marco = await mk('Marco Verdi', 'marco@pizzeria.it', 'SALA', 'Servizio sala', 'SALA');
  const { cassa: sofia, bar: paola } = await seedNewAccounts(prisma, hash);

  // Turni della settimana corrente (lunedì = locale chiuso)
  const monday = new Date();
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const at = (day, hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    const d = new Date(monday);
    d.setDate(d.getDate() + day + (h < 6 ? 1 : 0));
    d.setHours(h, m, 0, 0);
    return d;
  };
  const shifts = [];
  for (const d of [2, 3, 4, 5, 6]) shifts.push({ userId: luca.id, inizio: at(d, '18:00'), fine: at(d, d >= 4 ? '00:00' : '23:30'), ruolo: 'FORNO' });
  for (const d of [1, 2, 4, 5, 6]) shifts.push({ userId: giulia.id, inizio: at(d, '18:00'), fine: at(d, '23:00'), ruolo: 'CUCINA' });
  for (const d of [1, 3, 4, 5, 6]) shifts.push({ userId: marco.id, inizio: at(d, '18:30'), fine: at(d, '00:00'), ruolo: 'SALA' });
  for (const d of [1, 2, 4, 5, 6]) shifts.push({ userId: sofia.id, inizio: at(d, '18:30'), fine: at(d, '00:30'), ruolo: 'SALA' });
  for (const d of [1, 3, 4, 5, 6]) shifts.push({ userId: paola.id, inizio: at(d, '18:30'), fine: at(d, '00:00'), ruolo: 'BAR' });
  await prisma.shift.createMany({ data: shifts });

  // Storico: conti chiusi negli ultimi 6 giorni
  const r = rng(42);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const pizze = ['Margherita', 'Margherita', 'Diavola', 'Capricciosa', 'Bufalina', 'Quattro Formaggi', 'Marinara', 'Margherita', 'Diavola', 'Prosciutto e funghi', 'Salsiccia e friarielli', 'Crudo, rucola e grana'];
  const extra = ['Supplì', 'Tagliere misto', 'Patatine fritte', 'Bruschetta', 'Tiramisù', 'Spaghetti alla carbonara', 'Frittura di calamari', 'Lasagne al forno', 'Caprese'];
  const drinks = ['Acqua 0,75 l', 'Coca-Cola 33 cl', 'Birra alla spina 0,4 l', 'Calice di vino rosso'];
  const sala = tables.filter((t) => t.zona === 'Sala principale');

  async function closedOrder(day, minuteOfEvening, closeAt) {
    const coperti = 1 + Math.floor(r() * 5);
    const open = new Date(day);
    open.setHours(19, 0, 0, 0);
    open.setMinutes(open.getMinutes() + minuteOfEvening);
    const close = closeAt || new Date(open.getTime() + (50 + r() * 50) * 60000);
    if (closeAt) open.setTime(close.getTime() - 60 * 60000);
    const lines = [];
    for (let k = 0; k < coperti; k++) lines.push([pick(pizze), 1]);
    if (r() < 0.6) lines.push([pick(extra), 1 + Math.floor(r() * 2)]);
    lines.push([pick(drinks), Math.max(1, Math.floor(coperti / 2))]);
    const totale = lines.reduce((s, [n, q]) => s + Number(P[n].prezzo) * q, 0) + coperti * 2;
    await prisma.order.create({
      data: {
        tableId: pick(sala).id,
        userId: marco.id,
        stato: 'CHIUSO',
        coperti,
        totale,
        pagamento: r() < 0.65 ? 'CARTA' : 'CONTANTI',
        apertoIl: open,
        chiusoIl: close,
        items: {
          create: lines.map(([n, q]) => ({
            productId: P[n].id,
            quantita: q,
            prezzoUnitario: P[n].prezzo,
            reparto: P[n].reparto,
            stato: 'SERVITO',
            inviatoIl: new Date(open.getTime() + 5 * 60000),
          })),
        },
      },
    });
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let back = 6; back >= 1; back--) {
    const d = new Date(today);
    d.setDate(d.getDate() - back);
    if ((d.getDay() + 6) % 7 === 0) continue; // lunedì chiuso
    const n = [5, 6].includes(d.getDay()) || d.getDay() === 0 ? 34 : 22;
    for (let k = 0; k < n; k++) await closedOrder(d, Math.floor(r() * 200));
  }
  // Oggi: qualche conto già chiuso nelle ultime ore
  const now = Date.now();
  for (let k = 0; k < 12; k++) await closedOrder(today, 0, new Date(now - (10 + k * 9) * 60000));
  // Ieri alla stessa ora (per il confronto "vs ieri" in dashboard)
  const yesterday = new Date(today.getTime() - 24 * 60 * 60000);
  for (let k = 0; k < 11; k++) await closedOrder(yesterday, 0, new Date(now - 24 * 60 * 60000 - (12 + k * 10) * 60000));

  // Tavoli aperti in stati diversi, per provare subito il flusso
  const ago = (m) => new Date(now - m * 60000);
  const item = (n, q, stato, m, note = '') => ({
    productId: P[n].id, quantita: q, prezzoUnitario: P[n].prezzo, reparto: P[n].reparto, stato, inviatoIl: ago(m), note,
  });
  const open = [
    [1, 2, 35, 'OCCUPATO', [item('Margherita', 1, 'SERVITO', 25), item('Bufalina', 1, 'SERVITO', 25), item('Birra alla spina 0,4 l', 2, 'SERVITO', 30)]],
    [2, 4, 52, 'OCCUPATO', [item('Tagliere misto', 1, 'SERVITO', 45), item('Margherita', 2, 'IN_PREPARAZIONE', 6), item('Bufalina', 1, 'IN_PREPARAZIONE', 7), item('Acqua 0,75 l', 2, 'SERVITO', 48)]],
    [7, 6, 18, 'OCCUPATO', [item('Tagliere misto', 1, 'INVIATO', 12), item('Diavola', 2, 'INVIATO', 12, 'Una poco piccante'), item('Capricciosa', 2, 'INVIATO', 12), item('Coca-Cola 33 cl', 4, 'SERVITO', 15), item('Birra artigianale 0,5 l', 2, 'INVIATO', 4)]],
    [9, 3, 27, 'OCCUPATO', [item('Spaghetti alla carbonara', 1, 'PRONTO', 3), item('Lasagne al forno', 1, 'PRONTO', 3), item('Calice di vino rosso', 2, 'SERVITO', 20)]],
    [11, 4, 41, 'OCCUPATO', [item('Marinara', 3, 'IN_PREPARAZIONE', 9), item('Arancini', 2, 'SERVITO', 30), item('Birra alla spina 0,4 l', 4, 'SERVITO', 35)]],
    [15, 8, 60, 'CONTO', [item('Capricciosa', 2, 'SERVITO', 45), item('Margherita', 3, 'SERVITO', 45), item('Quattro Formaggi', 2, 'SERVITO', 45), item('Frittura di calamari', 1, 'SERVITO', 50), item('Calice di vino rosso', 4, 'SERVITO', 55), item('Tiramisù', 2, 'SERVITO', 10)]],
    [17, 2, 15, 'OCCUPATO', [item('Caprese', 1, 'IN_PREPARAZIONE', 5), item('Acqua 0,75 l', 1, 'SERVITO', 12), item('Calice di vino bianco', 2, 'IN_PREPARAZIONE', 3)]],
    [12, 1, 14, 'OCCUPATO', [item('Margherita', 1, 'INVIATO', 6, 'Con il sushi sopra. Sì, di nuovo.'), item('Acqua 0,75 l', 1, 'SERVITO', 12)]],
  ];
  for (const [num, coperti, m, stato, items] of open) {
    await prisma.table.update({ where: { id: T(num).id }, data: { stato } });
    await prisma.order.create({ data: { tableId: T(num).id, userId: marco.id, coperti, apertoIl: ago(m), items: { create: items } } });
  }
  // Pizza Personality: clienti abituali già seduti ai tavoli 2, 7 e 12
  const clienti = await seedCustomers(prisma, { userId: marco.id });
  for (const [num, nome] of [[2, 'Giorgio B.'], [7, 'Silvia M.'], [12, 'Sara']]) {
    if (clienti[nome]) await prisma.order.updateMany({ where: { tableId: T(num).id, stato: 'APERTO' }, data: { customerId: clienti[nome].id } });
  }

  // Prenotazioni della serata
  const oggi = new Date();
  await prisma.table.update({ where: { id: T(5).id }, data: { riservatoAlle: '20:30', riservatoNome: 'Ferri', riservatoIl: oggi } });
  await prisma.table.update({ where: { id: T(13).id }, data: { riservatoAlle: '21:00', riservatoNome: 'Colombo', riservatoIl: oggi } });
  await prisma.table.update({ where: { id: T(19).id }, data: { riservatoAlle: '21:30', riservatoNome: 'Greco', riservatoIl: oggi } });

  log(`Seed completato. Accesso demo (password "${DEMO_PASSWORD}"):`);
  log(`  titolare:   ${owner.email}`);
  log(`  personale:  ${sofia.email} (cassa), ${marco.email} (sala), ${luca.email} (pizzeria), ${giulia.email} (cucina), ${paola.email} (bar)`);
  log(`  cliente:    cliente@pizzeria.it · codice del tavolo ${DEMO_TABLE}: ${DEMO_CODE}`);
}

module.exports = { seed, syncCatalog, seedCustomers, DEMO_CODE, DEMO_TABLE };

if (require.main === module) {
  // In produzione i dati demo si caricano solo se richiesto esplicitamente (SEED_DEMO=1)
  if (process.env.NODE_ENV === 'production' && process.env.SEED_DEMO !== '1') {
    console.log('Seed saltato: in produzione imposta SEED_DEMO=1 per caricare i dati demo.');
    process.exit(0);
  }
  const prisma = require('../src/lib/prisma');
  seed(prisma, { reset: process.env.SEED_RESET === '1' || process.argv.includes('--reset'), sync: process.argv.includes('--sync') })
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
