import { Router } from 'express';
import { config } from '../config.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

export const configRouter = Router();

configRouter.get('/', requireAuth, requireAdmin, (_req, res) => {
  res.json({
    whatsappNumber: config.whatsappNumber,
    realtime: config.isVercel ? 'polling' : 'sse'
  });
});
