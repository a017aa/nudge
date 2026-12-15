import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { createClient } from '@libsql/client';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.resolve(process.env.SOURCE_DB_PATH || path.join(root, 'data/nudge.db'));
const uploadsDir = path.resolve(process.env.UPLOADS_DIR || path.join(root, 'uploads'));
const targetUrl = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL;
const targetToken = process.env.TURSO_AUTH_TOKEN || process.env.DATABASE_AUTH_TOKEN || '';
const replace = process.argv.includes('--replace');

if (!targetUrl) {
  console.error('Set DATABASE_URL (or TURSO_DATABASE_URL) to the remote Turso libSQL URL.');
  process.exit(1);
}
if (!targetUrl.startsWith('file:') && !targetToken) {
  console.error('Set DATABASE_AUTH_TOKEN (or TURSO_AUTH_TOKEN) to the Turso database token.');
  process.exit(1);
}
if (!fs.existsSync(sourcePath)) {
  console.error(`Local database not found: ${sourcePath}`);
  process.exit(1);
}

const source = new DatabaseSync(sourcePath, { readOnly: true });
const target = createClient({ url: targetUrl, authToken: targetToken });
const schema = fs.readFileSync(path.join(root, 'server/schema.sql'), 'utf8');
const tables = ['plans', 'users', 'payment_methods', 'payments', 'admin_avatars', 'reminder_logs'];

function readAll(table) {
  try {
    return source.prepare(`SELECT * FROM ${table}`).all();
  } catch {
    return [];
  }
}

function receiptBuffer(payment) {
  if (payment.file_data) return Buffer.from(payment.file_data);
  if (!payment.storage_key) return null;
  const absolute = path.resolve(uploadsDir, 'receipts', payment.storage_key);
  const receiptRoot = path.resolve(uploadsDir, 'receipts');
  if (!absolute.startsWith(`${receiptRoot}${path.sep}`) || !fs.existsSync(absolute)) return null;
  return fs.readFileSync(absolute);
}

async function main() {
  const existing = await target.execute('SELECT COUNT(*) AS count FROM plans').catch(() => ({ rows: [{ count: 0 }] }));
  if (Number(existing.rows[0]?.count || 0) > 0 && !replace) {
    console.error('Target already contains data. Re-run with --replace to wipe and copy the local database.');
    process.exit(1);
  }
  if (Number(existing.rows[0]?.count || 0) > 0) {
    await target.executeMultiple(`
      DROP TABLE IF EXISTS reminder_logs;
      DROP TABLE IF EXISTS admin_avatars;
      DROP TABLE IF EXISTS payments;
      DROP TABLE IF EXISTS payment_methods;
      DROP TABLE IF EXISTS users;
      DROP TABLE IF EXISTS plans;
    `);
  }
  await target.executeMultiple(schema);
  await target.execute('ALTER TABLE payments ADD COLUMN file_data BLOB').catch(() => {});

  const data = {
    plans: readAll('plans'),
    users: readAll('users'),
    paymentMethods: readAll('payment_methods'),
    payments: readAll('payments'),
    avatars: readAll('admin_avatars'),
    reminders: readAll('reminder_logs')
  };

  const tx = await target.transaction('write');
  try {
    for (const plan of data.plans) {
      await tx.execute({
        sql: `INSERT INTO plans (id, name, manager_email, manager_password_enc, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [plan.id, plan.name, plan.manager_email, plan.manager_password_enc, plan.created_at, plan.updated_at]
      });
    }

    for (const user of data.users) {
      await tx.execute({
        sql: `INSERT INTO users
              (id, full_name, email, phone, password_hash, role, plan_id, token_version, created_at, updated_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          user.id, user.full_name, user.email, user.phone, user.password_hash, user.role,
          user.plan_id, user.token_version, user.created_at, user.updated_at
        ]
      });
    }

    for (const method of data.paymentMethods) {
      await tx.execute({
        sql: `INSERT INTO payment_methods (id, label, details_enc, sort_order, updated_at)
              VALUES (?, ?, ?, ?, ?)`,
        args: [method.id, method.label, method.details_enc, method.sort_order, method.updated_at]
      });
    }

    for (const payment of data.payments) {
      const buffer = receiptBuffer(payment);
      await tx.execute({
        sql: `INSERT INTO payments
              (id, user_id, method, note, status, admin_note, file_url, file_data, storage_key,
               original_name, mime_type, size_bytes, sha256, created_at, reviewed_at, reviewed_by)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          payment.id, payment.user_id, payment.method, payment.note, payment.status,
          payment.admin_note, payment.file_url, buffer, payment.storage_key,
          payment.original_name, payment.mime_type, payment.size_bytes, payment.sha256,
          payment.created_at, payment.reviewed_at, payment.reviewed_by
        ]
      });
    }

    for (const avatar of data.avatars) {
      await tx.execute({
        sql: `INSERT INTO admin_avatars (user_id, mime_type, image, updated_at) VALUES (?, ?, ?, ?)`,
        args: [avatar.user_id, avatar.mime_type, Buffer.from(avatar.image), avatar.updated_at]
      });
    }

    for (const reminder of data.reminders) {
      await tx.execute({
        sql: `INSERT INTO reminder_logs
              (id, user_id, status, provider, message, provider_message_id, error_message, sent_by, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          reminder.id, reminder.user_id, reminder.status, reminder.provider, reminder.message,
          reminder.provider_message_id, reminder.error_message, reminder.sent_by, reminder.created_at
        ]
      });
    }

    await tx.commit();
  } catch (error) {
    await tx.rollback().catch(() => {});
    throw error;
  }

  const counts = {
    plans: data.plans.length,
    members: data.users.filter((user) => user.role === 'member').length,
    admins: data.users.filter((user) => user.role === 'admin').length,
    paymentMethods: data.paymentMethods.length,
    payments: data.payments.length,
    receiptsWithData: data.payments.filter((payment) => receiptBuffer(payment)).length,
    avatars: data.avatars.length,
    reminders: data.reminders.length
  };
  console.log('Migration complete:', counts);
  target.close();
  source.close();
}

main().catch((error) => {
  console.error('Migration failed:', error);
  try { target.close(); } catch {}
  try { source.close(); } catch {}
  process.exitCode = 1;
});
