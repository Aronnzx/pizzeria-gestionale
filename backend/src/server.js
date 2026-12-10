const app = require('./app');
const prisma = require('./lib/prisma');

const port = Number(process.env.PORT) || 4000;

const server = app.listen(port, () => {
  console.log(`API gestionale pizzeria in ascolto su http://localhost:${port}`);
  // i tavoli creati prima dei QR ricevono il loro codice
  require('./services/tables')
    .ensureTableCodes()
    .then((n) => n && console.log(`Codici QR assegnati a ${n} tavoli`))
    .catch((e) => console.error('Codici QR dei tavoli non assegnati:', e.message));
});

async function shutdown() {
  server.close();
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
