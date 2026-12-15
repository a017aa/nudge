import { Router } from 'express';
import { all, get } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/http.js';
import { userView } from '../utils/mappers.js';

export const dashboardRouter = Router();

dashboardRouter.get('/analytics', requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
  const plans = await all(
    `SELECT p.id, p.name, p.manager_email, p.manager_password_enc,
            COUNT(u.id) AS member_count
     FROM plans p
     LEFT JOIN users u ON u.plan_id = p.id AND u.role = 'member'
     GROUP BY p.id ORDER BY p.id`
  );
  const memberCount = Number((await get("SELECT COUNT(*) AS count FROM users WHERE role = 'member'")).count);
  const seatCapacity = plans.length * 6;

  res.json({
    stats: {
      planCount: plans.length,
      memberCount,
      memberLimit: 47,
      seatCapacity,
      seatsUsed: memberCount,
      seatsFree: Math.max(0, seatCapacity - memberCount),
      managersConfigured: plans.filter((plan) => plan.manager_email && plan.manager_password_enc).length
    },
    plans: plans.map((plan) => ({
      id: plan.id,
      name: plan.name,
      memberCount: Number(plan.member_count),
      capacity: 6,
      managerEmail: plan.manager_email || ''
    }))
  });
}));

dashboardRouter.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await get(
    `SELECT u.*, p.name AS plan_name FROM users u
     LEFT JOIN plans p ON p.id = u.plan_id WHERE u.id = ?`,
    req.user.id
  );
  if (!user) {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found.' } });
    return;
  }

  const plan = user.plan_id
    ? await get(
        `SELECT p.id, p.name, COUNT(u.id) AS member_count
         FROM plans p LEFT JOIN users u ON u.plan_id = p.id AND u.role = 'member'
         WHERE p.id = ? GROUP BY p.id`,
        user.plan_id
      )
    : null;

  res.json({
    user: userView(user),
    plan: plan ? {
      id: plan.id,
      name: plan.name,
      memberCount: Number(plan.member_count),
      capacity: 6
    } : null
  });
}));
