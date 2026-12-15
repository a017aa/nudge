import { Router } from 'express';
import { all, get, run } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { ApiError, asyncHandler, email, text } from '../utils/http.js';
import { planView } from '../utils/mappers.js';
import { encrypt } from '../crypto.js';
import { nowIso } from '../utils/dates.js';

export const plansRouter = Router();

async function plansWithMembers() {
  const plans = await all('SELECT * FROM plans ORDER BY id');
  const members = await all(
    "SELECT id, full_name, email, phone, plan_id FROM users WHERE role = 'member' ORDER BY full_name COLLATE NOCASE"
  );
  return plans.map((plan) => planView(plan, members.filter((member) => member.plan_id === plan.id)));
}

plansRouter.get('/', requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
  res.json({ plans: await plansWithMembers() });
}));

plansRouter.patch('/:id', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const plan = await get('SELECT * FROM plans WHERE id = ?', id);
  if (!plan) throw new ApiError(404, 'PLAN_NOT_FOUND', 'Plan not found.');

  const name = req.body?.name === undefined
    ? plan.name
    : text(req.body.name, 'Plan name', { min: 2, max: 60 });

  let managerEmail = plan.manager_email;
  if (req.body?.managerEmail !== undefined) {
    const raw = String(req.body.managerEmail || '').trim();
    managerEmail = raw ? email(raw) : null;
  }

  let managerPasswordEnc = plan.manager_password_enc;
  if (req.body?.managerPassword !== undefined) {
    const raw = String(req.body.managerPassword || '');
    if (raw.length > 500) throw new ApiError(422, 'VALIDATION_ERROR', 'Password is too long.');
    managerPasswordEnc = raw ? encrypt(raw) : null;
  }

  await run(
    'UPDATE plans SET name = ?, manager_email = ?, manager_password_enc = ?, updated_at = ? WHERE id = ?',
    name, managerEmail, managerPasswordEnc, nowIso(), id
  );

  const updated = await get('SELECT * FROM plans WHERE id = ?', id);
  const members = await all(
    "SELECT id, full_name, email, phone, plan_id FROM users WHERE role = 'member' AND plan_id = ? ORDER BY full_name COLLATE NOCASE",
    id
  );
  res.json({ plan: planView(updated, members) });
}));
