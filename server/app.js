import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { get } from './db.js';
import { requireAuth } from './middleware/auth.js';
import { openEventStream } from './realtime.js';
import { apiLimiter, loginLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/errors.js';
import { authRouter } from './routes/auth.js';
import { plansRouter } from './routes/plans.js';
import { usersRouter } from './routes/users.js';
import { paymentMethodsRouter } from './routes/payment-methods.js';
import { paymentsRouter } from './routes/payment-receipts.js';
import { remindersRouter } from './routes/reminders.js';
import { whatsappWebhookRouter } from './routes/whatsapp-webhook.js';
import { dashboardRouter } from './routes/dashboard.js';
import { configRouter } from './routes/config.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY === '1' || config.isVercel) app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    referrerPolicy: { policy: 'no-referrer' }
  }));
  app.use(express.json({
    limit: '100kb',
    verify: (req, _res, buffer) => {
      req.rawBody = Buffer.from(buffer);
    }
  }));
  app.use('/api', apiLimiter);

  app.get('/api/health', async (_req, res) => {
    try {
      await get('SELECT 1');
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'error' });
    }
  });

  app.use('/api/auth/login', loginLimiter);
  app.use('/api/auth', authRouter);
  app.use('/api/plans', plansRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/payment-methods', paymentMethodsRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/reminders', remindersRouter);
  app.use('/api/webhooks/whatsapp', whatsappWebhookRouter);
  app.use('/api/dashboard', dashboardRouter);
  app.use('/api/config', configRouter);
  app.get('/api/events', requireAuth, openEventStream);

  app.use(express.static(path.join(process.cwd(), 'public'), {
    index: 'index.html',
    setHeaders: (res, file) => {
      if (file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    }
  }));
  app.use('/api', notFound);
  app.use((_req, res) => res.sendFile(path.join(process.cwd(), 'public/index.html')));
  app.use(errorHandler);

  return app;
}
