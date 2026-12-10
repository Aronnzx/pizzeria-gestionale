const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const PASSWORD = process.env.SEED_PASSWORD || 'pizzeria2026';

async function login(email) {
  const agent = request.agent(app);
  await agent.post('/auth/login').send({ email, password: PASSWORD }).expect(200);
  return agent;
}

let owner;
let sala;
let cassa;
let pizzeria;
let cucina;
let cliente;

beforeAll(async () => {
  [owner, sala, cassa, pizzeria, cucina, cliente] = await Promise.all(
    ['titolare', 'marco', 'cassa', 'luca', 'giulia', 'cliente'].map((n) => login(`${n}@pizzeria.it`)),
  );
});

afterAll(async () => {
  await prisma.$disconnect();
});

const product = (nome) => prisma.product.findFirst({ where: { nome } });

describe('Menù pubblico (senza login)', () => {
  test('GET /public/menu: 10 voci in pizze, primi, dolci e bevande', async () => {
    const res = await request(app).get('/public/menu').expect(200);
    expect(res.body.locale.nomeLocale).toBeTruthy();
    const count = Object.fromEntries(res.body.categories.map((c) => [c.nome, c.products.length]));
    expect(count.Pizze).toBeGreaterThanOrEqual(10);
    for (const c of ['Primi', 'Dolci', 'Bevande']) expect(count[c]).toBe(10);
    // niente dati interni
    expect(res.body.categories[0].products[0].reparto).toBeUndefined();
  });

  test('GET /public/info risponde senza login', async () => {
    const res = await request(app).get('/public/info').expect(200);
    expect(typeof res.body.locale.coperto).toBe('number');
  });
});

describe('Ruoli: pizzeria e cucina vedono solo la propria coda', () => {
  test.each([
    ['get', '/tables'],
    ['get', '/products'],
    ['get', '/categories'],
    ['get', '/stats/live'],
    ['get', '/customers'],
    ['get', '/stock'],
    ['post', '/tables/1/orders'],
    ['post', '/orders/1/items'],
  ])('pizzeria: %s %s → 403', async (method, url) => {
    await pizzeria[method](url).send({}).expect(403);
  });

  test('la coda della pizzeria contiene solo il forno, anche chiedendo un altro reparto', async () => {
    const res = await pizzeria.get('/kitchen/queue?reparto=CUCINA').expect(200);
    expect(res.body.reparto).toBe('FORNO');
    const items = res.body.batches.flatMap((b) => b.items);
    expect(items.length).toBeGreaterThan(0);
    expect(items.every((i) => i.reparto === 'FORNO')).toBe(true);
  });

  test('la cucina vede solo la cucina', async () => {
    const res = await cucina.get('/kitchen/queue?reparto=TUTTI').expect(200);
    expect(res.body.reparto).toBe('CUCINA');
    expect(res.body.batches.flatMap((b) => b.items).every((i) => i.reparto === 'CUCINA')).toBe(true);
  });

  test('segnare pronto: solo i piatti del proprio reparto, mai "servito"', async () => {
    const table = await prisma.table.findFirst({ where: { stato: 'LIBERO', riservatoAlle: null }, orderBy: { numero: 'desc' } });
    const open = await sala.post(`/tables/${table.id}/orders`).send({ coperti: 2 }).expect(201);
    const [pizza, primo] = [await product('Margherita'), await product('Spaghetti al pomodoro')];
    const r = await sala.post(`/orders/${open.body.order.id}/items`).send({ items: [{ productId: pizza.id, quantita: 1 }, { productId: primo.id, quantita: 1 }] }).expect(201);
    const p = r.body.order.items.find((i) => i.productId === pizza.id);
    const c = r.body.order.items.find((i) => i.productId === primo.id);

    await pizzeria.patch(`/order-items/${c.id}/status`).send({ stato: 'PRONTO' }).expect(403);
    await cucina.patch(`/order-items/${p.id}/status`).send({ stato: 'PRONTO' }).expect(403);
    await pizzeria.patch('/order-items/status').send({ ids: [p.id, c.id], stato: 'PRONTO' }).expect(403);
    await pizzeria.patch(`/order-items/${p.id}/status`).send({ stato: 'IN_PREPARAZIONE' }).expect(200);
    await pizzeria.patch(`/order-items/${p.id}/status`).send({ stato: 'PRONTO' }).expect(200);
    await pizzeria.patch(`/order-items/${p.id}/status`).send({ stato: 'SERVITO' }).expect(403);
    await cucina.patch(`/order-items/${c.id}/status`).send({ stato: 'PRONTO' }).expect(200);
    await sala.patch('/order-items/status').send({ ids: [p.id, c.id], stato: 'SERVITO' }).expect(200);
    // un piatto servito non torna indietro dalla pizzeria
    await pizzeria.patch(`/order-items/${p.id}/status`).send({ stato: 'PRONTO' }).expect(403);

    await sala.post(`/orders/${open.body.order.id}/close`).send({ pagamento: 'CARTA' }).expect(403);
    await cassa.post(`/orders/${open.body.order.id}/close`).send({ pagamento: 'CARTA' }).expect(200);
  });

  test('la cassa vede tavoli, comande, coda e incassa; non le rotte del titolare', async () => {
    await cassa.get('/tables').expect(200);
    await cassa.get('/kitchen/queue').expect(200);
    await cassa.get('/stats/live').expect(200);
    await cassa.get('/stats/today').expect(403);
    await cassa.get('/users').expect(403);
  });
});

describe('Personale: il titolare assegna i ruoli', () => {
  test('crea un account cassa con il reparto giusto e la lista non mostra i clienti', async () => {
    const res = await owner.post('/users').send({ nome: 'Nuova Cassa', email: 'nuova.cassa@pizzeria.it', password: 'password123', ruolo: 'CASSA' }).expect(201);
    expect(res.body.user.ruolo).toBe('CASSA');
    expect(res.body.user.reparto).toBe('SALA');
    const list = await owner.get('/users').expect(200);
    expect(list.body.users.some((u) => u.ruolo === 'CLIENTE')).toBe(false);
    const up = await owner.put(`/users/${res.body.user.id}`).send({ ruolo: 'PIZZERIA' }).expect(200);
    expect(up.body.user.reparto).toBe('FORNO');
    await owner.post('/users').send({ nome: 'X', email: 'x@pizzeria.it', password: 'password123', ruolo: 'OWNER' }).expect(400);
    const c = await prisma.user.findUnique({ where: { email: 'cliente@pizzeria.it' } });
    await owner.put(`/users/${c.id}`).send({ attivo: false }).expect(404);
  });
});

describe('Cliente: registrazione, ordine al tavolo e preconto', () => {
  let nuovo;
  let tableNum;
  let codice;

  test('registrazione: account CLIENTE con profilo Pizza Personality se lo chiede', async () => {
    nuovo = request.agent(app);
    const res = await nuovo
      .post('/auth/register')
      .send({ nome: 'Giulio Test', email: 'giulio.test@example.com', password: 'password123', ricordami: true })
      .expect(201);
    expect(res.body.user.ruolo).toBe('CLIENTE');
    expect(res.body.user.passwordHash).toBeUndefined();
    const me = await nuovo.get('/me').expect(200);
    expect(me.body.user.ricordami).toBe(true);
    await request(app).post('/auth/register').send({ nome: 'Altro', email: 'giulio.test@example.com', password: 'password123' }).expect(409);
    await request(app).post('/auth/register').send({ nome: 'Corta', email: 'corta@example.com', password: '123' }).expect(400);
  });

  test('il cliente non entra nelle rotte del personale', async () => {
    for (const url of ['/tables', '/kitchen/queue', '/settings', '/users', '/customers', '/stats/live', '/shifts/me', '/notifications']) {
      await cliente.get(url).expect(403);
    }
    await cliente.patch('/order-items/status').send({ ids: [1], stato: 'PRONTO' }).expect(403);
  });

  test('il personale non usa le rotte del cliente', async () => {
    await sala.get('/cliente/tavolo/PIZZA').expect(403);
  });

  test('codice sbagliato: 404', async () => {
    await cliente.get('/cliente/tavolo/XXXXX').expect(404);
  });

  test('ordina dal tavolo libero (apre il tavolo), la cucina riceve i piatti, il preconto si aggiorna', async () => {
    const t = await prisma.table.findFirst({ where: { stato: 'LIBERO', riservatoAlle: null, numero: { gte: 3 } }, orderBy: { numero: 'asc' } });
    tableNum = t.numero;
    codice = t.codice;
    expect(codice).toMatch(/^[A-Z0-9]{5}$/);

    const info = await cliente.get(`/cliente/tavolo/${codice.toLowerCase()}`).expect(200);
    expect(info.body.tavolo.numero).toBe(tableNum);
    expect(info.body.conto).toBeNull();

    const [pizza, tiramisu, esaurito] = [await product('Diavola'), await product('Tiramisù'), await product('Frittatina di pasta')];
    await cliente.post(`/cliente/tavolo/${codice}/ordine`).send({ items: [{ productId: pizza.id, quantita: 1 }] }).expect(400); // mancano i coperti
    await cliente.post(`/cliente/tavolo/${codice}/ordine`).send({ coperti: 2, items: [{ productId: esaurito.id, quantita: 1 }] }).expect(409);

    const res = await cliente
      .post(`/cliente/tavolo/${codice}/ordine`)
      .send({ coperti: 2, items: [{ productId: pizza.id, quantita: 2, note: 'ben cotta' }, { productId: tiramisu.id, quantita: 1 }] })
      .expect(201);
    expect(res.body.conto.righe).toHaveLength(2);
    expect(res.body.conto.righe.every((r) => r.daCliente && r.stato === 'INVIATO')).toBe(true);
    expect(res.body.conto.conto.totale).toBeCloseTo(2 * Number(pizza.prezzo) + Number(tiramisu.prezzo) + 2 * 2, 2);

    // un secondo cliente allo stesso tavolo si aggiunge alla stessa comanda
    const altro = await nuovo.post(`/cliente/tavolo/${codice}/ordine`).send({ items: [{ productId: tiramisu.id, quantita: 1 }] }).expect(201);
    expect(altro.body.conto.id).toBe(res.body.conto.id);
    expect(altro.body.conto.righe).toHaveLength(3);

    const forno = await pizzeria.get('/kitchen/queue').expect(200);
    expect(forno.body.batches.some((b) => b.tavolo === tableNum && b.items.some((i) => i.daCliente && i.note === 'ben cotta'))).toBe(true);
    const avvisi = await sala.get('/notifications').expect(200);
    expect(avvisi.body.notifications.some((n) => n.messaggio.startsWith(`Tavolo ${tableNum}: nuovo ordine dal cliente`))).toBe(true);

    // Pizza Personality: il cliente con profilo è collegato al tavolo
    const order = await prisma.order.findUnique({ where: { id: res.body.conto.id }, include: { customer: true } });
    expect(order.customer?.nome).toBe('Chiara N.');
  });

  test('chiede il conto: il tavolo passa a "conto" e la cassa lo chiude', async () => {
    const res = await cliente.post(`/cliente/tavolo/${codice}/conto`).expect(200);
    expect(res.body.conto.contoRichiesto).toBe(true);
    const t = await prisma.table.findUnique({ where: { codice } });
    expect(t.stato).toBe('CONTO');
    await cassa.post(`/orders/${res.body.conto.id}/close`).send({ pagamento: 'CONTANTI' }).expect(200);
    const after = await cliente.get(`/cliente/tavolo/${codice}`).expect(200);
    expect(after.body.conto).toBeNull();
  });

  test('tavolo prenotato: il cliente non lo apre da solo', async () => {
    const t = await prisma.table.findFirst({ where: { riservatoAlle: { not: null }, stato: 'LIBERO' } });
    const p = await product('Margherita');
    const res = await cliente.post(`/cliente/tavolo/${t.codice}/ordine`).send({ coperti: 2, items: [{ productId: p.id, quantita: 1 }] });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/prenotato/);
  });

  test('il cliente toglie il consenso: il profilo Pizza Personality viene cancellato', async () => {
    await nuovo.put('/me/ricordami').send({ attivo: false }).expect(200);
    const me = await nuovo.get('/me').expect(200);
    expect(me.body.user.ricordami).toBe(false);
    const u = await prisma.user.findUnique({ where: { email: 'giulio.test@example.com' } });
    expect(await prisma.customer.count({ where: { userId: u.id } })).toBe(0);
  });

  test('il titolare può rigenerare il codice QR di un tavolo', async () => {
    const t = await prisma.table.findFirst({ where: { numero: tableNum } });
    const res = await owner.post(`/tables/${t.id}/codice`).expect(200);
    expect(res.body.table.codice).not.toBe(t.codice);
    await cliente.get(`/cliente/tavolo/${t.codice}`).expect(404);
    await sala.post(`/tables/${t.id}/codice`).expect(403);
  });
});

describe('Prenotazioni: valgono solo per la sera in cui sono fatte', () => {
  test('una prenotazione di ieri sparisce da sola', async () => {
    const t = await prisma.table.findFirst({ where: { stato: 'LIBERO', riservatoAlle: null }, orderBy: { numero: 'desc' } });
    const ieri = new Date(Date.now() - 26 * 3600 * 1000);
    await prisma.table.update({ where: { id: t.id }, data: { riservatoAlle: '20:00', riservatoNome: 'Vecchia', riservatoIl: ieri } });
    const res = await sala.get('/tables').expect(200);
    const row = res.body.tables.find((x) => x.id === t.id);
    expect(row.riservatoAlle).toBeNull();
    await sala.patch(`/tables/${t.id}/reservation`).send({ ora: '21:00', nome: 'Oggi' }).expect(200);
    const again = await sala.get('/tables').expect(200);
    expect(again.body.tables.find((x) => x.id === t.id).riservatoAlle).toBe('21:00');
    await sala.patch(`/tables/${t.id}/reservation`).send({ ora: null }).expect(200);
  });
});
