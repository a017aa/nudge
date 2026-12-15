import { Router } from 'express';
import { all, get, run } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { ApiError, asyncHandler, text } from '../utils/http.js';
import { encrypt } from '../crypto.js';
import { paymentMethodView } from '../utils/mappers.js';
import { nowIso } from '../utils/dates.js';
import { broadcast } from '../realtime.js';

export const paymentMethodsRouter = Router();
paymentMethodsRouter.use(requireAuth);

paymentMethodsRouter.get('/', asyncHandler(async (_req, res) => {
  const rows = await all('SELECT * FROM payment_methods ORDER BY sort_order, id');
  res.json({ paymentMethods: rows.map(paymentMethodView) });
}));

paymentMethodsRouter.patch('/:id', requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await get('SELECT * FROM payment_methods WHERE id = ?', id);
  if (!existing) throw new ApiError(404, 'METHOD_NOT_FOUND', 'Payment method not found.');

  const label = req.body?.label === undefined
    ? existing.label
    : text(req.body.label, 'Label', { min: 2, max: 80 });
  const details = req.body?.details === undefined
    ? existing.details_enc
    : (String(req.body.details || '').trim() ? encrypt(String(req.body.details).trim().slice(0, 500)) : null);

  await run(
    'UPDATE payment_methods SET label = ?, details_enc = ?, updated_at = ? WHERE id = ?',
    label, details, nowIso(), id
  );

  broadcast('payment-methods');
  res.json({
    paymentMethod: paymentMethodView(await get('SELECT * FROM payment_methods WHERE id = ?', id))
  });
}));
