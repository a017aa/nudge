import { rateLimit } from 'express-rate-limit';

const handler = (_req, res) => {
  res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } });
};

export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 12,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler
});

export const apiLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 1200,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler
});
