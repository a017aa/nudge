import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { config } from './config.js';
import { closeDb, resetSchema, transaction } from './db.js';
import { nowIso } from './utils/dates.js';

const PLANS = Array.from({ length: 8 }, (_, index) => `Family ${index + 1}`);
const PAYMENT_METHODS = [
  'M10',
  'Kapital Bank · Card 1',
  'Kapital Bank · Card 2',
  'ABB · Card 1',
  'ABB · Card 2',
  'Leobank'
];

export async function ensureSeed({ reset = false, quiet = false } = {}) {
  if (reset) await resetSchema();

  const result = await transaction(async (tx) => {
    const now = nowIso();
    let createdPlans = 0;
    let createdMethods = 0;
    let createdAdmin = false;

    if (!(await tx.get('SELECT COUNT(*) AS count FROM plans')).count) {
      for (const name of PLANS) {
        await tx.run('INSERT INTO plans (name, created_at, updated_at) VALUES (?, ?, ?)', name, now, now);
        createdPlans += 1;
      }
    }

    if (!(await tx.get('SELECT COUNT(*) AS count FROM payment_methods')).count) {
      for (const [index, label] of PAYMENT_METHODS.entries()) {
        await tx.run(
          'INSERT INTO payment_methods (label, details_enc, sort_order, updated_at) VALUES (?, NULL, ?, ?)',
          label, index, now
        );
        createdMethods += 1;
      }
    }

    if (!(await tx.get("SELECT id FROM users WHERE role = 'admin'"))) {
      if (!config.seed.adminEmail || !config.seed.adminPassword) {
        throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD before seeding the first admin.');
      }
      const hash = await bcrypt.hash(config.seed.adminPassword, 10);
      await tx.run(
        `INSERT INTO users (full_name, email, phone, password_hash, role, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'admin', ?, ?)`,
        config.seed.adminName, config.seed.adminEmail, '+994500000000', hash, now, now
      );
      createdAdmin = true;
    }

    return { createdPlans, createdMethods, createdAdmin };
  });

  if (!quiet) {
    console.log(`[seed] ${result.createdPlans} plans, ${result.createdMethods} payment methods, ${result.createdAdmin ? 1 : 0} admin created.`);
  }
  return result;
}

const isCli = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isCli) {
  const reset = process.argv.includes('--reset');
  ensureSeed({ reset })
    .then(() => {
      console.log(`[seed] Admin: ${config.seed.adminEmail} / ADMIN_PASSWORD from .env`);
      closeDb();
    })
    .catch((error) => {
      console.error('[seed] Xəta:', error);
      process.exitCode = 1;
    });
}
