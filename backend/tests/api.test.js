const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/lib/prisma');

const PASSWORD = process.env.SEED_PASSWORD || 'pizzeria2026';

async function login(email) {
  const agent = request.agent(app);
  const res = await agent.post('/auth/login').send({ email, password: PASSWORD });
  expect(res.status).toBe(200);
  return agent;
}

let owner;
let staff;
let cassa;

beforeAll(async () => {
  owner = await login('titolare@pizzeria.it');
  staff = await login('marco@pizzeria.it');
  cassa = await login('cassa@pizzeria.it');
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Accesso', () => {
  test('login corretto imposta un cookie httpOnly', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'luca@pizzeria.it', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.user.ruolo).toBe('PIZZERIA');
    expect(res.body.user.passwordHash).toBeUndefined();
    const cookie = res.headers['set-cookie'][0];
    expect(cookie).toMatch(/token=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });

  test('password sbagliata: 401', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'luca@pizzeria.it', password: 'sbagliata' });
    expect(res.status).toBe(401);
  });

  test('email non valida: 400', async () => {
    const res = await request(app).post('/auth/login').send({ email: 'non-una-email', password: 'x' });
    expect(res.status).toBe(400);
  });

  test('GET /me restituisce utente e ruolo', async () => {
    const res = await owner.get('/me');
    expect(res.status).toBe(200);
    expect(res.body.user.ruolo).toBe('OWNER');
  });

  test('logout cancella la sessione', async () => {
    const agent = await login('giulia@pizzeria.it');
    await agent.post('/auth/logout').expect(200);
    await agent.get('/me').expect(401);
  });
});

describe('Rotte protette senza login: 401', () => {
  test.each([
    ['get', '/me'],
    ['get', '/tables'],
    ['get', '/products'],
    ['get', '/kitchen/queue'],
    ['get', '/stats/today'],
    ['get', '/users'],
    ['post', '/orders/1/close'],
    ['put', '/settings'],
  ])('%s %s', async (method, url) => {
    const res = await request(app)[method](url).send({});
    expect(res.status).toBe(401);
  });
});

describe('Permessi: il dipendente riceve 403 sulle rotte del titolare', () => {
  test.each([
    ['get', '/stats/today', undefined],
    ['get', '/users', undefined],
    ['post', '/users', { nome: 'Test', email: 'x@y.it', password: '12345678' }],
    ['post', '/products', { nome: 'Pizza', prezzo: 5, reparto: 'FORNO', categoryId: 1 }],
    ['put', '/products/1', { prezzo: 1 }],
    ['delete', '/products/1', undefined],
    ['put', '/settings', { coperto: 0 }],
    ['post', '/tables', { numero: 99 }],
    ['post', '/shifts', { userId: 1, inizio: '2030-01-01T18:00', fine: '2030-01-01T23:00', ruolo: 'SALA' }],
    ['get', '/shifts', undefined],
    ['get', '/orders/export.csv', undefined],
    ['post', '/stock', { nome: 'Sale', unita: 'kg' }],
    ['delete', '/stock/1', undefined],
  ])('%s %s', async (method, url, body) => {
    const res = await staff[method](url).send(body);
    expect(res.status).toBe(403);
  });

  test('foto del prodotto: solo galleria interna o indirizzo https', async () => {
    const p = await prisma.product.findFirst({ where: { nome: 'Marinara' } });
    await owner.put(`/products/${p.id}`).send({ immagine: '/img/menu/marinara.jpg' }).expect(200);
    await owner.put(`/products/${p.id}`).send({ immagine: '/img/../segreto.jpg' }).expect(400);
    await owner.put(`/products/${p.id}`).send({ immagine: 'javascript:alert(1)' }).expect(400);
  });

  test('il dipendente può segnare un prodotto esaurito', async () => {
    const p = await prisma.product.findFirst({ where: { nome: 'Marinara' } });
    await staff.patch(`/products/${p.id}/availability`).send({ disponibile: false }).expect(200);
    await staff.patch(`/products/${p.id}/availability`).send({ disponibile: true }).expect(200);
  });

  test('il dipendente vede solo i propri turni', async () => {
    const res = await login('luca@pizzeria.it').then((a) => a.get('/shifts/me'));
    expect(res.status).toBe(200);
    const luca = await prisma.user.findUnique({ where: { email: 'luca@pizzeria.it' } });
    expect(res.body.shifts.length).toBeGreaterThan(0);
    expect(res.body.shifts.every((s) => s.userId === luca.id)).toBe(true);
  });
});

describe('Flusso completo: tavolo → comanda → cucina → conto', () => {
  let table;
  let order;
  let margherita;
  let acqua;

  beforeAll(async () => {
    table = await prisma.table.findFirst({ where: { stato: 'LIBERO' }, orderBy: { numero: 'asc' } });
    margherita = await prisma.product.findFirst({ where: { nome: 'Margherita' } });
    acqua = await prisma.product.findFirst({ where: { nome: 'Acqua 0,75 l' } });
  });

  test('apre il tavolo', async () => {
    const res = await staff.post(`/tables/${table.id}/orders`).send({ coperti: 2 });
    expect(res.status).toBe(201);
    order = res.body.order;
    expect(order.table.stato).toBe('OCCUPATO');
  });

  test('non si apre due volte lo stesso tavolo', async () => {
    const res = await staff.post(`/tables/${table.id}/orders`).send({ coperti: 2 });
    expect(res.status).toBe(409);
  });

  test('aggiunge piatti con nota e salva il prezzo del momento', async () => {
    const res = await staff.post(`/orders/${order.id}/items`).send({
      items: [
        { productId: margherita.id, quantita: 2, note: 'senza basilico' },
        { productId: acqua.id, quantita: 1 },
      ],
    });
    expect(res.status).toBe(201);
    expect(res.body.order.items).toHaveLength(2);
    expect(res.body.order.items[0].note).toBe('senza basilico');
    expect(res.body.order.items[0].prezzoUnitario).toBe(7.5);
    expect(res.body.order.conto.totale).toBe(2 * 7.5 + 2.5 + 2 * 2);
    order = res.body.order;
  });

  test('un prodotto esaurito non si può ordinare', async () => {
    const esaurito = await prisma.product.findFirst({ where: { disponibile: false } });
    const res = await staff.post(`/orders/${order.id}/items`).send({ items: [{ productId: esaurito.id, quantita: 1 }] });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/esaurito/);
  });

  test('la pizza compare nella coda del forno, la bevanda al bar', async () => {
    const forno = await staff.get('/kitchen/queue?reparto=FORNO');
    expect(forno.status).toBe(200);
    const ids = forno.body.batches.flatMap((b) => b.items.map((i) => i.id));
    const pizza = order.items.find((i) => i.productId === margherita.id);
    expect(ids).toContain(pizza.id);
    const bar = await staff.get('/kitchen/queue?reparto=BAR');
    expect(bar.body.batches.flatMap((b) => b.items.map((i) => i.id))).toContain(order.items.find((i) => i.productId === acqua.id).id);
  });

  test('cambio prezzo del titolare: il conto aperto non cambia', async () => {
    await owner.put(`/products/${margherita.id}`).send({ prezzo: 8 }).expect(200);
    const res = await staff.get(`/orders/${order.id}`);
    expect(res.body.order.conto.totale).toBe(2 * 7.5 + 2.5 + 2 * 2);
    await owner.put(`/products/${margherita.id}`).send({ prezzo: 7.5 }).expect(200);
  });

  test('stato aggiornato: in preparazione, poi pronto con avviso alla sala', async () => {
    const pizza = order.items.find((i) => i.productId === margherita.id);
    await staff.patch(`/order-items/${pizza.id}/status`).send({ stato: 'IN_PREPARAZIONE' }).expect(200);
    const res = await staff.patch(`/order-items/${pizza.id}/status`).send({ stato: 'PRONTO' });
    expect(res.status).toBe(200);
    expect(res.body.item.stato).toBe('PRONTO');
    const n = await staff.get('/notifications');
    expect(n.body.notifications.some((x) => x.messaggio.includes(`Tavolo ${table.numero}`))).toBe(true);
  });

  test('passaggio di stato non valido: 409', async () => {
    const drink = order.items.find((i) => i.productId === acqua.id);
    await staff.patch(`/order-items/${drink.id}/status`).send({ stato: 'SERVITO' }).expect(409);
  });

  test('solo il titolare annulla un piatto già inviato', async () => {
    const drink = order.items.find((i) => i.productId === acqua.id);
    await staff.patch(`/order-items/${drink.id}/status`).send({ stato: 'ANNULLATO' }).expect(403);
    await owner.patch(`/order-items/${drink.id}/status`).send({ stato: 'ANNULLATO' }).expect(200);
  });

  test('il tavolo chiede il conto e viene chiuso', async () => {
    await staff.post(`/orders/${order.id}/request-bill`).expect(200);
    const before = await owner.get('/stats/today');
    // la sala non incassa: chiude la cassa
    await staff.post(`/orders/${order.id}/close`).send({ pagamento: 'CARTA' }).expect(403);
    const res = await cassa.post(`/orders/${order.id}/close`).send({ pagamento: 'CARTA' });
    expect(res.status).toBe(200);
    expect(res.body.order.stato).toBe('CHIUSO');
    expect(res.body.order.totale).toBe(2 * 7.5 + 2 * 2); // acqua annullata
    const t = await prisma.table.findUnique({ where: { id: table.id } });
    expect(t.stato).toBe('LIBERO');
    const after = await owner.get('/stats/today');
    expect(after.body.oggi.conti).toBe(before.body.oggi.conti + 1);
    expect(after.body.oggi.incasso).toBeCloseTo(before.body.oggi.incasso + 19, 2);
  });

  test('un conto chiuso non si chiude due volte', async () => {
    await cassa.post(`/orders/${order.id}/close`).send({ pagamento: 'CARTA' }).expect(409);
  });

  test('export CSV degli ordini del giorno', async () => {
    const res = await owner.get('/orders/export.csv');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toMatch(/Ordine;Tavolo/);
  });
});

describe('Gestione dipendenti e sicurezza', () => {
  test('un dipendente disattivato non accede più, anche con un token valido', async () => {
    const created = await owner
      .post('/users')
      .send({ nome: 'Paolo Test', email: 'paolo@pizzeria.it', password: 'password1', mansione: 'Servizio sala', reparto: 'SALA' });
    expect(created.status).toBe(201);
    const paolo = request.agent(app);
    await paolo.post('/auth/login').send({ email: 'paolo@pizzeria.it', password: 'password1' }).expect(200);
    await paolo.get('/tables').expect(200);

    await owner.put(`/users/${created.body.user.id}`).send({ attivo: false }).expect(200);
    await paolo.get('/tables').expect(401);
    await request(app).post('/auth/login').send({ email: 'paolo@pizzeria.it', password: 'password1' }).expect(403);
  });

  test('le password sono salvate solo come hash bcrypt', async () => {
    const u = await prisma.user.findUnique({ where: { email: 'paolo@pizzeria.it' } });
    expect(u.passwordHash).not.toBe('password1');
    expect(u.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  test('email duplicata: 409', async () => {
    const res = await owner.post('/users').send({ nome: 'Doppio', email: 'marco@pizzeria.it', password: 'password1' });
    expect(res.status).toBe(409);
  });

  test('turni: il titolare crea, non si sovrappongono', async () => {
    const luca = await prisma.user.findUnique({ where: { email: 'luca@pizzeria.it' } });
    const body = { userId: luca.id, inizio: '2031-03-05T10:00:00', fine: '2031-03-05T14:00:00', ruolo: 'FORNO' };
    await owner.post('/shifts').send(body).expect(201);
    await owner.post('/shifts').send({ ...body, inizio: '2031-03-05T12:00:00', fine: '2031-03-05T16:00:00' }).expect(409);
    await owner.post('/shifts').send({ ...body, fine: '2031-03-05T09:00:00' }).expect(400);
  });

  test('header di sicurezza di Helmet', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('Dashboard, magazzino e prenotazioni', () => {
  test('dashboard operativa visibile anche al dipendente, senza incassi', async () => {
    const res = await staff.get('/stats/live');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('comandeAttive');
    expect(res.body).toHaveProperty('coperti.oggi');
    expect(res.body.topMenu.length).toBeGreaterThan(0);
    expect(JSON.stringify(res.body)).not.toMatch(/incasso/);
  });

  test('il titolare vede incasso e confronto con ieri', async () => {
    const res = await owner.get('/stats/today');
    expect(res.status).toBe(200);
    expect(res.body.oggi).toHaveProperty('incassoIeri');
  });

  test('magazzino: carico e scarico, mai sotto zero', async () => {
    const item = await prisma.stockItem.findFirst({ where: { nome: 'Farina 00' } });
    const start = Number(item.quantita);
    const up = await staff.patch(`/stock/${item.id}/adjust`).send({ delta: 5 });
    expect(up.status).toBe(200);
    expect(up.body.item.quantita).toBe(start + 5);
    await staff.patch(`/stock/${item.id}/adjust`).send({ delta: -10000 }).expect(409);
    await staff.patch(`/stock/${item.id}/adjust`).send({ delta: -5 }).expect(200);
  });

  test('prenotazione di un tavolo libero, annullata quando il cliente si siede', async () => {
    const t = await prisma.table.findFirst({ where: { stato: 'LIBERO', riservatoAlle: null }, orderBy: { numero: 'desc' } });
    const r = await staff.patch(`/tables/${t.id}/reservation`).send({ ora: '21:15', nome: 'Rossi' });
    expect(r.status).toBe(200);
    expect(r.body.table.riservatoAlle).toBe('21:15');
    await staff.patch(`/tables/${t.id}/reservation`).send({ ora: '25:00' }).expect(400);
    await staff.post(`/tables/${t.id}/orders`).send({ coperti: 2 }).expect(201);
    const after = await prisma.table.findUnique({ where: { id: t.id } });
    expect(after.riservatoAlle).toBeNull();
    const busy = await staff.patch(`/tables/${t.id}/reservation`).send({ ora: '22:00', nome: 'X' });
    expect(busy.status).toBe(409);
  });

  test('la lista tavoli riporta zona e fase della comanda', async () => {
    const res = await staff.get('/tables');
    expect(res.body.tables.some((t) => t.zona === 'Dehor')).toBe(true);
    const open = res.body.tables.find((t) => t.ordine);
    expect(open.ordine).toHaveProperty('fase');
    expect(open.ordine).toHaveProperty('totale');
  });
});
