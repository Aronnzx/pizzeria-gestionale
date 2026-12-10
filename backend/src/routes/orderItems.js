const router = require('express').Router();
const { z } = require('zod');
const { validate, idParam } = require('../lib/http');
const { auth, requireRole, RUOLI } = require('../middleware/auth');
const orders = require('../services/orders');

// Stato dei piatti: solo titolare e sala. Pizzeria, cucina e bar vedono la coda ma non la modificano; la cassa nemmeno.
router.use(auth, requireRole(...RUOLI.SALA));

const stato = z.enum(['INVIATO', 'IN_PREPARAZIONE', 'PRONTO', 'SERVITO', 'ANNULLATO']);

// PATCH /order-items/status: più piatti insieme ("Tutto pronto")
router.patch(
  '/status',
  validate(z.object({ ids: z.array(z.number().int().positive()).min(1).max(100), stato })),
  async (req, res) => {
    res.json({ items: await orders.updateItemsStatus(req.body.ids, req.body.stato, req.user) });
  },
);

// PATCH /order-items/:id/status: cambia stato di preparazione (ANNULLATO solo titolare)
router.patch('/:id/status', validate(z.object({ stato })), async (req, res) => {
  const [item] = await orders.updateItemsStatus([idParam(req)], req.body.stato, req.user);
  res.json({ item });
});

module.exports = router;
