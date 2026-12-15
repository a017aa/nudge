import 'dotenv/config';
import path from 'node:path';

const isProduction = process.env.NODE_ENV === 'production';
const isVercel = Boolean(process.env.VERCEL);
const root = process.cwd();
const jwtSecret = process.env.JWT_SECRET?.trim();
const credentialsKey = process.env.CREDENTIALS_KEY?.trim();
const databaseUrl = process.env.DATABASE_URL?.trim();
const uploadMaxBytes = Number(process.env.UPLOAD_MAX_BYTES) || 4 * 1024 * 1024;

if (isVercel && !databaseUrl) {
  throw new Error('DATABASE_URL must point to a Turso/libSQL database on Vercel.');
}

if (isProduction && (!jwtSecret || jwtSecret.length < 32 || jwtSecret.startsWith('change-me'))) {
  throw new Error('JWT_SECRET must be a unique value of at least 32 characters.');
}
if (isProduction && (!credentialsKey || credentialsKey.length < 32 || credentialsKey.startsWith('change-me'))) {
  throw new Error('CREDENTIALS_KEY must be a unique value of at least 32 characters.');
}

export const config = {
  isProduction,
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || '127.0.0.1',
  appUrl: process.env.APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://127.0.0.1:3000'),
  dbPath: path.resolve(process.env.DB_PATH || 'data/nudge.db'),
  databaseUrl: databaseUrl || `file:${(process.env.DB_PATH || 'data/nudge.db').replace(/\\/g, '/')}`,
  databaseAuthToken: process.env.DATABASE_AUTH_TOKEN || '',
  isVercel,
  timezone: process.env.APP_TIMEZONE || 'Asia/Baku',
  jwt: {
    secret: jwtSecret || 'local-development-secret-change-me-please-32chars',
    expiresIn: process.env.JWT_EXPIRES_IN || '12h'
  },
  credentialsKey: credentialsKey || jwtSecret || 'local-credentials-key-change-me-32chars',
  whatsappNumber: String(process.env.WHATSAPP_NUMBER || '').replace(/\D/g, ''),
  whatsappCloud: {
    token: process.env.WHATSAPP_TOKEN || '',
    phoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
    apiVersion: process.env.META_API_VERSION || 'v23.0',
    templateName: process.env.WHATSAPP_TEMPLATE_NAME || '',
    templateLanguage: process.env.WHATSAPP_TEMPLATE_LANG || 'en_US'
  },
  uploadsDir: path.resolve(process.env.UPLOADS_DIR || 'uploads'),
  uploadMaxBytes: isVercel ? Math.min(uploadMaxBytes, 4 * 1024 * 1024) : uploadMaxBytes,
  seed: {
    onStart: process.env.SEED_ON_START !== 'false',
    adminName: process.env.ADMIN_NAME || 'Aysel Rəhimova',
    adminEmail: (process.env.ADMIN_EMAIL || 'admin@nudge.az').toLowerCase(),
    adminPassword: process.env.ADMIN_PASSWORD || 'Admin123!'
  }
};
