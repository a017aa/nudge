import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { all, get, run } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import {
  ApiError, asyncHandler, email, integer, password, phone, text
} from '../utils/http.js';
import { userView } from '../utils/mappers.js';
import { nowIso } from '../utils/dates.js';

export const usersRouter = Router();
usersRouter.use(requireAuth, requireAdmin);

const MEMBER_SELECT = `
  SELECT u.*, p.name AS plan_name
  FROM users u JOIN plans p ON p.id = u.plan_id
  WHERE u.role = 'member'
`;

const members = () => all(`${MEMBER_SELECT} ORDER BY u.full_name COLLATE NOCASE`);

async function assertCapacity(planId) {
  const plan = await get('SELECT id, name FROM plans WHERE id = ?', planId);
  if (!plan) throw new ApiError(422, 'PLAN_NOT_FOUND', 'Family plan not found.');
  const count = (await get(
    "SELECT COUNT(*) AS count FROM users WHERE role = 'member' AND plan_id = ?",
    planId
  )).count;
  if (Number(count) >= 6) throw new ApiError(409, 'PLAN_FULL', 'This family plan is full (6 members).');
  return plan;
}

usersRouter.get('/', asyncHandler(async (_req, res) => {
  res.json({ users: (await members()).map(userView) });
}));

usersRouter.post('/', asyncHandler(async (req, res) => {
  const total = (await get("SELECT COUNT(*) AS count FROM users WHERE role = 'member'")).count;
  if (Number(total) >= 47) throw new ApiError(409, 'MEMBER_LIMIT', 'Member limit reached (47).');

  const fullName = text(req.body?.fullName, 'Full name', { min: 2, max: 120 });
  const emailValue = email(req.body?.email);
  const phoneValue = phone(req.body?.phone);
  const passwordValue = password(req.body?.password);
  const planId = integer(req.body?.planId, 'plan');
  await assertCapacity(planId);

  const hash = await bcrypt.hash(passwordValue, 10);
  const id = (await run(
    `INSERT INTO users (full_name, email, phone, password_hash, role, plan_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'member', ?, ?, ?)`,
    fullName, emailValue, phoneValue, hash, planId, nowIso(), nowIso()
  )).lastInsertRowid;

  res.status(201).json({
    user: userView(await get(`${MEMBER_SELECT} AND u.id = ?`, id))
  });
}));

usersRouter.patch('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await get('SELECT * FROM users WHERE id = ?', id);
  if (!existing) throw new ApiError(404, 'USER_NOT_FOUND', 'Member not found.');
  if (existing.role !== 'member') throw new ApiError(400, 'ADMIN_PROTECTED', 'Admin account cannot be edited here.');

  const fullName = req.body?.fullName === undefined
    ? existing.full_name
    : text(req.body.fullName, 'Full name', { min: 2, max: 120 });
  const emailValue = req.body?.email === undefined ? existing.email : email(req.body.email);
  const phoneValue = req.body?.phone === undefined ? existing.phone : phone(req.body.phone);
  const planId = req.body?.planId === undefined ? existing.plan_id : integer(req.body.planId, 'plan');

  if (planId !== existing.plan_id) await assertCapacity(planId);

  let passwordHash = existing.password_hash;
  let tokenVersion = existing.token_version;
  if (req.body?.password) {
    passwordHash = await bcrypt.hash(password(req.body.password), 10);
    tokenVersion += 1;
  }

  await run(
    `UPDATE users SET full_name = ?, email = ?, phone = ?, plan_id = ?,
      password_hash = ?, token_version = ?, updated_at = ? WHERE id = ?`,
    fullName, emailValue, phoneValue, planId, passwordHash, tokenVersion, nowIso(), id
  );

  res.json({ user: userView(await get(`${MEMBER_SELECT} AND u.id = ?`, id)) });
}));

usersRouter.delete('/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await get('SELECT role FROM users WHERE id = ?', id);
  if (!existing) throw new ApiError(404, 'USER_NOT_FOUND', 'Member not found.');
  if (existing.role !== 'member') throw new ApiError(400, 'ADMIN_PROTECTED', 'Admin account cannot be deleted.');

  await run('DELETE FROM users WHERE id = ?', id);
  res.status(204).end();
}));
