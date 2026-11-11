const { HttpError } = require('../lib/http');

function notFound(req, res) {
  res.status(404).json({ error: 'Risorsa non trovata' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });

  if (err && err.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Elemento non trovato' });
    if (err.code === 'P2002') return res.status(409).json({ error: 'Esiste già un elemento con questi dati' });
    if (err.code === 'P2003') return res.status(409).json({ error: 'Elemento collegato ad altri dati' });
  }
  // Problemi di database: messaggio chiaro invece di un generico 500
  const msg = String(err?.message || '');
  if (err?.code === 'P2021' || /does not exist in the current database|relation .* does not exist/i.test(msg)) {
    console.error(err);
    return res.status(503).json({ error: 'Database non inizializzato: esegui "npm run setup" nella cartella del progetto' });
  }
  if (err?.name === 'PrismaClientInitializationError' || /ECONNREFUSED|Can't reach database|connect ECONN|password authentication failed|database .* does not exist/i.test(msg)) {
    console.error(err);
    return res.status(503).json({ error: 'Database non raggiungibile: avvia PostgreSQL ("npm run db:up") e controlla DATABASE_URL in backend/.env' });
  }
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON non valido' });

  console.error(err);
  res.status(500).json({ error: 'Errore interno del server' });
}

module.exports = { notFound, errorHandler };
