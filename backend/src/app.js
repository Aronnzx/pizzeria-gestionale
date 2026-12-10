require('dotenv').config();
process.env.TZ = process.env.TZ || 'Europe/Rome'; // "oggi" = giornata italiana

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { clean } = require('./lib/http');
const { notFound, errorHandler } = require('./middleware/errors');

const app = express();
app.set('trust proxy', 1); // dietro Render/Vercel: IP reale per il limite tentativi

app.use(helmet());
app.use(
  cors({
    origin: (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map((s) => s.trim()),
    credentials: true,
  }),
);
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

// Tutte le risposte JSON: Decimal -> Number, niente passwordHash
app.use((req, res, next) => {
  const json = res.json.bind(res);
  res.json = (body) => json(clean(body));
  next();
});

app.get('/health', (req, res) => res.json({ ok: true }));

app.use('/auth', require('./routes/auth'));
app.use('/me', require('./routes/me'));
app.use('/users', require('./routes/users'));
app.use('/categories', require('./routes/categories'));
app.use('/products', require('./routes/products'));
app.use('/tables', require('./routes/tables'));
app.use('/orders', require('./routes/orders'));
app.use('/order-items', require('./routes/orderItems'));
app.use('/kitchen', require('./routes/kitchen'));
app.use('/stats', require('./routes/stats'));
app.use('/shifts', require('./routes/shifts'));
app.use('/settings', require('./routes/settings'));
app.use('/notifications', require('./routes/notifications'));
app.use('/stock', require('./routes/stock'));
app.use('/customers', require('./routes/customers'));
app.use('/public', require('./routes/public'));
app.use('/cliente', require('./routes/cliente'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
