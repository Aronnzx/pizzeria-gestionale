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
let staff;
let cassa;
let margherita;

beforeAll(async () => {
  owner = await login('titolare@pizzeria.it');
  staff = await login('marco@pizzeria.it');
  cassa = await login('cassa@pizzeria.it');
  margherita = await prisma.product.findFirst({ where: { nome: 'Margherita' } });
});

afterAll(async () => {
  await prisma.$disconnect();
});

/** Apre un tavolo libero, collega il cliente, ordina e chiude il conto. Restituisce la risposta della chiusura. */
async function visit(customerId, items) {
  const table = await prisma.table.findFirst({ where: { stato: 'LIBERO', riservatoAlle: null, numero: { gte: 10 } }, orderBy: { numero: 'asc' } });
  const open = await staff.post(`/tables/${table.id}/orders`).send({ coperti: 2 }).expect(201);
  const id = open.body.order.id;
  await staff.patch(`/orders/${id}/customer`).send({ customerId }).expect(200);
  await staff.post(`/orders/${id}/items`).send({ items }).expect(201);
  const closed = await cassa.post(`/orders/${id}/close`).send({ pagamento: 'CARTA' }).expect(200);
  return closed.body.order;
}

describe('Pizza Personality: accesso', () => {
  test('senza login: 401', async () => {
    await request(app).get('/customers').expect(401);
    await request(app).post('/customers').send({ nome: 'X', consenso: true }).expect(401);
  });

  test('il dipendente vede i clienti; solo il titolare li cancella', async () => {
    const res = await staff.get('/customers').expect(200);
    expect(res.body.customers.length).toBeGreaterThanOrEqual(8);
    await staff.delete(`/customers/${res.body.customers[0].id}`).expect(403);
  });
});

describe('Pizza Personality: profili demo', () => {
  test('avatar assegnati in base a visite e abitudini', async () => {
    const { body } = await staff.get('/customers').expect(200);
    const by = Object.fromEntries(body.customers.map((c) => [c.nome, c]));
    expect(by['Giorgio B.'].avatar).toBe('leggenda-pizzeria');
    expect(by['Silvia M.'].avatar).toBe('capitano-diavola');
    expect(by['Paolo T.'].avatar).toBe('re-margherita');
    expect(by['Elena C.'].avatar).toBe('maestro-olive');
    expect(by['Luca F.'].avatar).toBe('esploratore-menu');
    expect(by['Anna R.'].avatar).toBe('amico-forno');
    expect(by['Marta S.'].avatar).toBe('nuovo-esploratore');
    expect(by['Giorgio B.'].tavolo).toBe(2);
  });

  test('la scheda spiega le abitudini con i numeri', async () => {
    const list = await staff.get('/customers?q=paolo').expect(200);
    expect(list.body.customers).toHaveLength(1);
    const { body } = await staff.get(`/customers/${list.body.customers[0].id}`).expect(200);
    const c = body.customer;
    expect(c.visite).toBe(3);
    expect(c.abitudini[0]).toMatchObject({ nome: 'Margherita', evidenza: '3 visite su 3' });
    expect(c.titoli.map((t) => t.key)).toEqual(expect.arrayContaining(['nuovo-esploratore', 're-margherita']));
    expect(c.eventi.every((e) => e.vistoIl)).toBe(true); // le feste dei dati demo sono già state fatte
  });

  test('Sara: ritratto personale, titolo ironico e preferito fuori menù', async () => {
    const list = (await staff.get('/customers?q=Sara').expect(200)).body.customers;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ nome: 'Sara', avatar: 'ritratto-sara', titolo: 'Ambasciatrice della Pizza-Sushi', preferito: 'Pizza con il sushi', tavolo: 12 });
    const c = (await staff.get(`/customers/${list[0].id}`).expect(200)).body.customer;
    expect(c.abitudini[0]).toMatchObject({ nome: 'Margherita', evidenza: '4 visite su 4' });
    expect(c.titoloAuto).toBe('Re della Margherita');
    // scegliere un titolo a mano e poi tornare al ritratto
    const r1 = await staff.patch(`/customers/${c.id}`).send({ avatar: 're-margherita' }).expect(200);
    expect(r1.body.customer.avatar).toBe('re-margherita');
    const r2 = await staff.patch(`/customers/${c.id}`).send({ avatar: null }).expect(200);
    expect(r2.body.customer.avatar).toBe('ritratto-sara');
    await staff.patch(`/customers/${c.id}`).send({ ritratto: 'inesistente' }).expect(400);
    await staff.patch(`/customers/${c.id}`).send({ titoloPersonale: 'x'.repeat(41) }).expect(400);
  });

  test('ricerca per telefono', async () => {
    const res = await staff.get('/customers?q=347%202345').expect(200);
    expect(res.body.customers.map((c) => c.nome)).toEqual(['Silvia M.']);
  });
});

describe('Pizza Personality: nuovo cliente, abitudini e traguardi', () => {
  let id;

  test('senza consenso non si crea il profilo', async () => {
    const res = await staff.post('/customers').send({ nome: 'Test Senza' });
    expect(res.status).toBe(400);
    await staff.post('/customers').send({ nome: 'Test', consenso: false }).expect(400);
    await staff.post('/customers').send({ nome: 'Test', telefono: 'abc', consenso: true }).expect(400);
  });

  test('con il consenso: profilo base "Nuovo esploratore"', async () => {
    const res = await staff.post('/customers').send({ nome: 'Chiara P.', telefono: '+39 320 111 2222', consenso: true }).expect(201);
    id = res.body.customer.id;
    expect(res.body.customer).toMatchObject({ visite: 0, avatar: 'nuovo-esploratore', titolo: 'Nuovo esploratore', abitudini: [] });
  });

  test('alla terza Margherita nasce l\'abitudine, festeggiata una volta sola', async () => {
    const a = await visit(id, [{ productId: margherita.id, quantita: 1 }]);
    expect(a.eventi).toEqual([]);
    const b = await visit(id, [{ productId: margherita.id, quantita: 1 }]);
    expect(b.eventi).toEqual([]);
    const c = await visit(id, [{ productId: margherita.id, quantita: 2 }]);
    expect(c.eventi).toHaveLength(1);
    expect(c.eventi[0]).toMatchObject({ tipo: 'ABITUDINE', chiave: String(margherita.id), titolo: 'Margherita', vistoIl: null });

    const p = (await staff.get(`/customers/${id}`).expect(200)).body.customer;
    expect(p.avatar).toBe('re-margherita');
    expect(p.abitudini[0].quantitaTipica).toBe(1);
    expect(p.ultimaVolta[0]).toMatchObject({ nome: 'Margherita', quantita: 2 });

    // segnata come vista
    await staff.post(`/customers/${id}/events/seen`).send({}).expect(200);
    const again = (await staff.get(`/customers/${id}`).expect(200)).body.customer;
    expect(again.eventi.every((e) => e.vistoIl)).toBe(true);
  });

  test('il quinto conto di Silvia fa scattare il traguardo delle 5 visite', async () => {
    const sara = (await staff.get('/customers?q=Silvia').expect(200)).body.customers[0];
    const t7 = await prisma.table.findFirst({ where: { numero: 7 } });
    const order = (await staff.get(`/tables/${t7.id}/order`).expect(200)).body.order;
    expect(order.customer).toMatchObject({ id: sara.id, nome: 'Silvia M.' });
    const closed = await cassa.post(`/orders/${order.id}/close`).send({ pagamento: 'CONTANTI' }).expect(200);
    expect(closed.body.order.eventi.map((e) => [e.tipo, e.chiave])).toContainEqual(['TRAGUARDO', '5']);
    const p = (await staff.get(`/customers/${sara.id}`).expect(200)).body.customer;
    expect(p.visite).toBe(5);
    expect(p.titoli.map((t) => t.key)).toContain('amico-forno');
  });

  test('un cliente non può stare a due tavoli; il conto chiuso non si collega più', async () => {
    const giorgio = (await staff.get('/customers?q=Giorgio').expect(200)).body.customers[0];
    const table = await prisma.table.findFirst({ where: { stato: 'LIBERO', riservatoAlle: null, numero: { gte: 10 } }, orderBy: { numero: 'asc' } });
    const open = await staff.post(`/tables/${table.id}/orders`).send({ coperti: 1 }).expect(201);
    const res = await staff.patch(`/orders/${open.body.order.id}/customer`).send({ customerId: giorgio.id });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/tavolo 2/);
    await staff.patch(`/orders/${open.body.order.id}/customer`).send({ customerId: 999999 }).expect(404);
    await staff.delete(`/orders/${open.body.order.id}`).expect(200);

    const closed = await prisma.order.findFirst({ where: { stato: 'CHIUSO' } });
    await staff.patch(`/orders/${closed.id}/customer`).send({ customerId: id }).expect(409);
  });

  test('avatar scelto a mano, e ritorno all\'automatico', async () => {
    await staff.patch(`/customers/${id}`).send({ avatar: 'non-esiste' }).expect(400);
    const set = await staff.patch(`/customers/${id}`).send({ avatar: 'amico-forno', note: 'Tavolo tranquillo' }).expect(200);
    expect(set.body.customer).toMatchObject({ avatar: 'amico-forno', avatarAuto: 're-margherita', note: 'Tavolo tranquillo' });
    const auto = await staff.patch(`/customers/${id}`).send({ avatar: null }).expect(200);
    expect(auto.body.customer.avatar).toBe('re-margherita');
  });

  test('il titolare cancella il profilo: gli ordini restano senza cliente', async () => {
    const before = await prisma.order.count({ where: { customerId: id } });
    expect(before).toBe(3);
    await owner.delete(`/customers/${id}`).expect(200);
    await staff.get(`/customers/${id}`).expect(404);
    expect(await prisma.customerEvent.count({ where: { customerId: id } })).toBe(0);
    expect(await prisma.order.count({ where: { customerId: null, stato: 'CHIUSO', coperti: 2, items: { some: { productId: margherita.id } } } })).toBeGreaterThanOrEqual(3);
  });
});

describe('Studio Scontrini: impostazioni', () => {
  test('il titolare sceglie template, testi e illustrazione', async () => {
    const res = await owner
      .put('/settings')
      .send({ scontrinoTemplate: 'pizza-royal', scontrinoImmagine: false, scontrinoTesti: { 'pizza-royal': { titolo: 'Per sua maestà', messaggio: 'Grazie!' } }, animazioni: false })
      .expect(200);
    expect(res.body.settings).toMatchObject({ scontrinoTemplate: 'pizza-royal', scontrinoImmagine: false, animazioni: false });
    expect(res.body.settings.scontrinoTesti['pizza-royal'].titolo).toBe('Per sua maestà');
    await owner.put('/settings').send({ scontrinoTemplate: 'inventato' }).expect(400);
    await owner.put('/settings').send({ scontrinoTesti: { 'pizza-royal': { titolo: 'x'.repeat(41) } } }).expect(400);
    await staff.put('/settings').send({ scontrinoTemplate: 'minimal' }).expect(403);
    await owner.put('/settings').send({ scontrinoTemplate: 'il-solito', scontrinoImmagine: true, scontrinoTesti: {}, animazioni: true }).expect(200);
  });
});
