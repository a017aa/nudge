import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';
import { config } from './config.js';

const schema = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'schema.sql'), 'utf8');

export const db = createClient({
  url: config.databaseUrl,
  authToken: config.databaseAuthToken || undefined
});

const normalize = (params) => params.map((value) => (value === undefined ? null : value));

async function migrateSchema() {
  const result = await db.execute("PRAGMA table_info('payments')");
  const columns = new Set(result.rows.map((row) => row.name));
  if (!columns.has('file_data')) {
    await db.execute('ALTER TABLE payments ADD COLUMN file_data BLOB');
  }
}

let schemaReady = null;

export function ensureDatabase() {
  if (!schemaReady) {
    schemaReady = (async () => {
      await db.executeMultiple(schema);
      await migrateSchema();
    })().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

async function execute(sql, params, executor = db) {
  await ensureDatabase();
  return executor.execute({ sql, args: normalize(params) });
}

export async function all(sql, ...params) {
  const result = await execute(sql, params);
  return result.rows;
}

export async function get(sql, ...params) {
  const result = await execute(sql, params);
  return result.rows[0] ?? null;
}

export async function run(sql, ...params) {
  const result = await execute(sql, params);
  return {
    changes: Number(result.rowsAffected),
    lastInsertRowid: Number(result.lastInsertRowid ?? 0)
  };
}

function transactionApi(tx) {
  const executeTx = (sql, params) => tx.execute({ sql, args: normalize(params) });
  return {
    all: async (sql, ...params) => (await executeTx(sql, params)).rows,
    get: async (sql, ...params) => (await executeTx(sql, params)).rows[0] ?? null,
    run: async (sql, ...params) => {
      const result = await executeTx(sql, params);
      return {
        changes: Number(result.rowsAffected),
        lastInsertRowid: Number(result.lastInsertRowid ?? 0)
      };
    }
  };
}

export async function transaction(fn) {
  await ensureDatabase();
  const tx = await db.transaction('write');
  try {
    const result = await fn(transactionApi(tx));
    await tx.commit();
    return result;
  } catch (error) {
    await tx.rollback().catch(() => {});
    throw error;
  }
}

export async function resetSchema() {
  await ensureDatabase();
  await db.executeMultiple(`
    DROP TABLE IF EXISTS reminder_logs;
    DROP TABLE IF EXISTS admin_avatars;
    DROP TABLE IF EXISTS payments;
    DROP TABLE IF EXISTS payment_methods;
    DROP TABLE IF EXISTS users;
    DROP TABLE IF EXISTS plans;
  `);
  await db.executeMultiple(schema);
  await migrateSchema();
}

export function closeDb() {
  db.close();
}
