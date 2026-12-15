import { Router } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { run } from '../db.js';
import { asyncHandler, integer } from '../utils/http.js';
import { nowIso } from '../utils/dates.js';
import {
  buildReminder,
  eligibleMembers,
  monthLabel,
  normalizeLocale,
  providerStatus,
  sendReminder,
  templateParameters
} from '../reminders.js';

export const remindersRouter = Router();
remindersRouter.use(requireAuth, requireAdmin);

function optionalPlanId(value) {
  if (value === undefined || value === null || value === '') return null;
  return integer(value, 'plan');
}

remindersRouter.get('/queue', asyncHandler(async (req, res) => {
  const locale = normalizeLocale(req.query.lang);
  const planId = optionalPlanId(req.query.planId);
  const members = await eligibleMembers(planId);
  res.json({
    count: members.length,
    planId,
    month: monthLabel(locale),
    provider: providerStatus(),
    preview: members[0] ? buildReminder(members[0].full_name, locale) : '',
    members: members.map((member) => ({
      id: member.id,
      fullName: member.full_name,
      phone: member.phone,
      planName: member.plan_name || ''
    }))
  });
}));

remindersRouter.post('/send', asyncHandler(async (req, res) => {
  const locale = normalizeLocale(req.body?.lang);
  const planId = optionalPlanId(req.body?.planId);
  const members = await eligibleMembers(planId);
  const provider = providerStatus();
  const results = new Array(members.length);
  let cursor = 0;

  const worker = async () => {
    while (cursor < members.length) {
      const index = cursor;
      cursor += 1;
      const member = members[index];
      const message = buildReminder(member.full_name, locale);
      const delivery = await sendReminder(
        member.phone,
        message,
        templateParameters()
      );
      await run(
        `INSERT INTO reminder_logs
          (user_id, status, provider, message, provider_message_id, error_message, sent_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        member.id, delivery.status, delivery.provider, message,
        delivery.messageId, delivery.error, req.user.id, nowIso()
      );
      results[index] = {
        memberId: member.id,
        status: delivery.status,
        provider: delivery.provider,
        error: delivery.error
      };
    }
  };

  await Promise.all(Array.from({ length: Math.min(5, members.length) }, worker));

  res.json({
    total: results.length,
    sent: results.filter((item) => item.status === 'sent').length,
    simulated: results.filter((item) => item.status === 'simulated').length,
    failed: results.filter((item) => item.status === 'failed').length,
    provider,
    results
  });
}));
