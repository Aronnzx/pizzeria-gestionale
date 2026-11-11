const { Prisma } = require('@prisma/client');

/** Errore con codice HTTP, gestito dal middleware degli errori. */
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Converte ricorsivamente Decimal di Prisma in Number, così il JSON ha numeri veri. */
function clean(value) {
  if (value === null || value === undefined) return value;
  if (Prisma.Decimal.isDecimal(value)) return Number(value);
  if (value instanceof Date) return value;
  if (Array.isArray(value)) return value.map(clean);
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === 'passwordHash') continue; // mai inviare l'hash al client
      out[k] = clean(v);
    }
    return out;
  }
  return value;
}

/** Middleware Zod: valida body o query e sostituisce i dati con quelli puliti. */
function validate(schema, where = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[where] ?? {});
    if (!result.success) {
      const first = result.error.issues[0];
      return res.status(400).json({
        error: first ? `${first.path.join('.') || 'dati'}: ${first.message}` : 'Dati non validi',
        details: result.error.issues,
      });
    }
    if (where === 'query') req.valid = result.data;
    else req.body = result.data;
    next();
  };
}

/** Legge un id numerico dai parametri della rotta. */
function idParam(req, name = 'id') {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, 'Identificativo non valido');
  return n;
}

function startOfDay(d = new Date()) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

const money = (n) => Math.round(Number(n) * 100) / 100;

module.exports = { HttpError, clean, validate, idParam, startOfDay, money };
