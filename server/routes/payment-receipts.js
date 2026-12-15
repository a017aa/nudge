import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import { config } from '../config.js';
import { all, get, run } from '../db.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { detectFileType, receiptUpload } from '../middleware/receipt-upload.js';
import { ApiError, asyncHandler, integer, text } from '../utils/http.js';
import { nowIso } from '../utils/dates.js';
import { broadcast } from '../realtime.js';

export const paymentsRouter = Router();
paymentsRouter.use(requireAuth);

const PAYMENT_SELECT = `
  SELECT pay.*, u.full_name AS member_name, u.email AS member_email,
         p.name AS plan_name
  FROM payments pay
  JOIN users u ON u.id = pay.user_id
  LEFT JOIN plans p ON p.id = u.plan_id
`;

function mapPayment(row) {
  if (!row) return null;
  return {
    id: row.id,
    method: row.method,
    note: row.note,
    status: row.status,
    adminNote: row.admin_note,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    receipt: {
      fileUrl: `/api/payments/${row.id}/receipt`,
      originalName: row.original_name,
      mimeType: row.mime_type,
      sizeBytes: row.size_bytes
    },
    member: {
      id: row.user_id,
      fullName: row.member_name,
      email: row.member_email,
      planName: row.plan_name || null
    }
  };
}

async function paymentRow(id) {
  return get(`${PAYMENT_SELECT} WHERE pay.id = ?`, id);
}

function receiptPath(storageKey) {
  const root = path.resolve(config.uploadsDir, 'receipts');
  const absolute = path.resolve(root, storageKey);
  if (!absolute.startsWith(`${root}${path.sep}`)) {
    throw new ApiError(400, 'INVALID_PATH', 'Invalid receipt path.');
  }
  return absolute;
}

function safeName(name) {
  return path.basename(String(name || 'receipt'))
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[^\p{L}\p{N}._ -]/gu, '_')
    .slice(0, 160) || 'receipt';
}

paymentsRouter.get('/', asyncHandler(async (req, res) => {
  const rows = req.user.role === 'admin'
    ? await all(`${PAYMENT_SELECT} ORDER BY CASE pay.status WHEN 'pending' THEN 0 ELSE 1 END, pay.created_at DESC`)
    : await all(`${PAYMENT_SELECT} WHERE pay.user_id = ? ORDER BY pay.created_at DESC`, req.user.id);

  res.json({
    payments: rows.map(mapPayment),
    pendingCount: req.user.role === 'admin'
      ? Number((await get("SELECT COUNT(*) AS count FROM payments WHERE status = 'pending'")).count)
      : undefined
  });
}));

paymentsRouter.post('/', receiptUpload.single('receipt'), asyncHandler(async (req, res) => {
  if (req.user.role !== 'member') {
    throw new ApiError(403, 'FORBIDDEN', 'Only members can submit receipts.');
  }
  if (!req.file) throw new ApiError(422, 'FILE_REQUIRED', 'Choose a receipt file.');

  const methodId = integer(req.body?.methodId, 'payment method');
  const method = await get('SELECT label FROM payment_methods WHERE id = ?', methodId);
  if (!method) throw new ApiError(422, 'METHOD_NOT_FOUND', 'Payment method not found.');

  const note = text(req.body?.note ?? '', 'Note', { min: 0, max: 500, required: false }) || '';
  const detected = detectFileType(req.file.buffer);
  if (!detected) throw new ApiError(422, 'INVALID_FILE', 'Receipt content is not a supported image or PDF.');

  const date = new Date().toISOString();
  const storageKey = `${date.slice(0, 4)}/${date.slice(5, 7)}/${crypto.randomUUID()}.${detected.extension}`;

  const inserted = await run(
    `INSERT INTO payments
      (user_id, method, note, file_url, file_data, storage_key, original_name,
       mime_type, size_bytes, sha256, created_at)
     VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?)`,
    req.user.id,
    method.label,
    note,
    req.file.buffer,
    storageKey,
    safeName(req.file.originalname),
    detected.mime,
    req.file.size,
    crypto.createHash('sha256').update(req.file.buffer).digest('hex'),
    nowIso()
  );

  broadcast('payments');
  res.status(201).json({ payment: mapPayment(await paymentRow(inserted.lastInsertRowid)) });
}));

paymentsRouter.get('/:id/receipt', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const payment = await get(
    'SELECT id, user_id, storage_key, mime_type, original_name, file_data FROM payments WHERE id = ?',
    id
  );
  if (!payment) throw new ApiError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
  if (req.user.role !== 'admin' && payment.user_id !== req.user.id) {
    throw new ApiError(403, 'FORBIDDEN', 'You cannot view this receipt.');
  }

  const ascii = payment.original_name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  res.setHeader('Content-Type', payment.mime_type);
  res.setHeader('Content-Disposition', `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(payment.original_name)}`);
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (payment.file_data) {
    res.send(Buffer.from(payment.file_data));
    return;
  }

  const absolute = receiptPath(payment.storage_key);
  try {
    await fs.promises.access(absolute, fs.constants.R_OK);
  } catch {
    throw new ApiError(404, 'FILE_MISSING', 'Receipt file is missing.');
  }
  res.sendFile(absolute);
}));

paymentsRouter.patch('/:id/review', requireAdmin, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const existing = await get('SELECT id FROM payments WHERE id = ?', id);
  if (!existing) throw new ApiError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');

  const status = req.body?.status;
  if (!['approved', 'rejected'].includes(status)) {
    throw new ApiError(422, 'INVALID_STATUS', 'Status must be approved or rejected.');
  }
  const adminNote = text(req.body?.adminNote ?? '', 'Admin note', { min: 0, max: 500, required: false }) || '';

  await run(
    'UPDATE payments SET status = ?, admin_note = ?, reviewed_at = ?, reviewed_by = ? WHERE id = ?',
    status, adminNote, nowIso(), req.user.id, id
  );
  broadcast('payments');
  res.json({ payment: mapPayment(await paymentRow(id)) });
}));
