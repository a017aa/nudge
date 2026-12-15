import crypto from 'node:crypto';
import { Router } from 'express';

export const whatsappWebhookRouter = Router();

function tokenMatches(received, expected) {
  const a = Buffer.from(String(received ?? ''));
  const b = Buffer.from(String(expected ?? ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function signatureIsValid(req) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) return true;

  const received = req.get('x-hub-signature-256') || '';
  if (!received.startsWith('sha256=')) return false;

  const expected = `sha256=${crypto
    .createHmac('sha256', appSecret)
    .update(req.rawBody || Buffer.alloc(0))
    .digest('hex')}`;

  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

whatsappWebhookRouter.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expectedToken = process.env.VERIFY_TOKEN;

  if (!expectedToken) {
    console.error('[whatsapp] VERIFY_TOKEN is not configured.');
    res.status(500).send('VERIFY_TOKEN is not configured.');
    return;
  }

  if (mode !== 'subscribe' || !tokenMatches(token, expectedToken)) {
    res.sendStatus(403);
    return;
  }

  if (challenge === undefined) {
    res.status(400).send('Missing hub.challenge.');
    return;
  }

  res.status(200).type('text/plain').send(String(challenge));
});

whatsappWebhookRouter.post('/', (req, res) => {
  if (!signatureIsValid(req)) {
    res.sendStatus(401);
    return;
  }

  const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
  let messages = 0;
  let statuses = 0;

  for (const entry of entries) {
    for (const change of entry.changes || []) {
      messages += change.value?.messages?.length || 0;
      statuses += change.value?.statuses?.length || 0;
    }
  }

  console.log(`[whatsapp] received ${messages} message(s), ${statuses} status(es)`);
  res.status(200).send('EVENT_RECEIVED');
});
