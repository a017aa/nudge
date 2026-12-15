# Nudge — Spotify Family

Private Spotify Family subscription management. Admin creates plans/members; members sign in, upload payment receipts, and the admin approves or rejects them. Minimal Express + libSQL/SQLite + vanilla Tailwind UI with English, Azerbaijani and Turkish, plus a light/dark theme. Runs locally on a file database or on Vercel with Turso.

## Assumptions

- The 8 plans are seeded and editable. Extra plans are not created because the scope is fixed at 8.
- Only the admin creates accounts; there is no public registration.
- Members get a plan page and a Payments page for receipt uploads. Admin-only analytics covers seats, members, and manager setup.
- Payment methods are the six editable records requested, visible to signed-in members. Payment history is a receipt-review record with pending/approved/rejected status, not a subscription billing engine.
- Payment method edits, admin review notes, and payment status changes stream to open member/admin pages over authenticated Server-Sent Events (SSE) locally. Vercel uses 10-second polling because serverless instances cannot share SSE connections.
- Manager passwords and payment details are AES-256-GCM encrypted at rest. Receipts are stored as database blobs so Vercel needs no persistent disk.
- Member WhatsApp buttons link directly to the member's own phone number. Automatic reminders use Meta WhatsApp Cloud API credentials from `.env`; without them sends are simulated and logged.

## Run

Requires Node.js 22.

```powershell
npm install
npm run build
npm run seed
npm start
```

Open `http://127.0.0.1:3000`.

Seeded admin:

```text
admin@nudge.az / Admin123!
```

Change `ADMIN_PASSWORD` before first use. `npm run seed` is safe for an existing database; `npm run db:reset` deletes all current data.

## Environment

```env
DATABASE_URL=libsql://your-database.turso.io
DATABASE_AUTH_TOKEN=...
JWT_SECRET=32+ random characters
CREDENTIALS_KEY=32+ different random characters
ADMIN_EMAIL=admin@nudge.az
ADMIN_PASSWORD=...
WHATSAPP_NUMBER=994501234567
WHATSAPP_TOKEN=
WHATSAPP_PHONE_NUMBER_ID=
META_API_VERSION=v23.0
WHATSAPP_TEMPLATE_NAME=
WHATSAPP_TEMPLATE_LANG=en_US
UPLOAD_MAX_BYTES=4194304
```

Leave `DATABASE_URL` unset for local development and the app uses `data/nudge.db`. On Vercel it is required and must point to Turso. Keep `CREDENTIALS_KEY` stable; changing it makes stored manager/payment data unreadable.

For live automatic reminders, create a WhatsApp Business app in Meta, set `WHATSAPP_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`, then restart. Business-initiated messages need an approved template with one body variable; set `WHATSAPP_TEMPLATE_NAME` and `WHATSAPP_TEMPLATE_LANG`. Without an approved template, Meta only allows free-form text inside a 24-hour conversation window.

## Deploy to Vercel + Turso

Vercel functions cannot persist `data/nudge.db` or `uploads/`. Create a free Turso database first, copy the current data into it, then deploy.

1. Create a database in the [Turso dashboard](https://turso.tech/app) or with the Turso CLI:

```bash
turso auth signup
turso db create nudge
turso db show nudge --url
turso db tokens create nudge
```

2. Stop the local app, then copy the existing users, plans, payments and receipt blobs into Turso:

```powershell
$env:DATABASE_URL="libsql://..."
$env:DATABASE_AUTH_TOKEN="..."
npm run db:migrate:turso -- --replace
```

Use `--replace` only when the Turso database is empty or you intend to overwrite it.

3. Install and log in to the Vercel CLI, then add these project environment variables in the Vercel dashboard (or with `vercel env add`):

```text
DATABASE_URL             libsql://...
DATABASE_AUTH_TOKEN      ...
JWT_SECRET               your existing local value
CREDENTIALS_KEY          your existing local value
SEED_ON_START            true
UPLOAD_MAX_BYTES         4194304
WHATSAPP_NUMBER          optional display number
WHATSAPP_TOKEN           leave empty for now
WHATSAPP_PHONE_NUMBER_ID leave empty for now
```

Use the same `CREDENTIALS_KEY` as the local `.env`; otherwise existing payment method details and Spotify manager passwords cannot be decrypted. `.env` and `data/` are excluded by `.vercelignore`.

4. Deploy from this directory:

```bash
npx vercel login
npx vercel --prod
```

Vercel serves `public/` statically and routes `/api/*` to the Express app in `api/`. The health check is `https://your-project.vercel.app/api/health`. Realtime updates use polling on Vercel.

## Schema

Core tables: `plans`, `users`, `payment_methods`, `payments`, `admin_avatars`, `reminder_logs`. Missing tables and indexes are created automatically on startup. Full SQL: [`server/schema.sql`](server/schema.sql).

```sql
CREATE TABLE plans (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  manager_email TEXT,
  manager_password_enc TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  plan_id INTEGER REFERENCES plans(id) ON DELETE RESTRICT,
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK ((role = 'admin' AND plan_id IS NULL) OR (role = 'member' AND plan_id IS NOT NULL))
);

CREATE TABLE payment_methods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  label TEXT NOT NULL UNIQUE COLLATE NOCASE,
  details_enc TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending'
         CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note TEXT NOT NULL DEFAULT '',
  file_url TEXT NOT NULL,
  file_data BLOB,
  storage_key TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  sha256 TEXT NOT NULL,
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL
);
```

SQLite triggers enforce both limits: max 6 members per plan and 47 members total.

## API

```text
POST   /api/auth/login
GET    /api/auth/me
PATCH  /api/auth/profile             admin
POST   /api/auth/avatar              admin · multipart image
DELETE /api/auth/avatar              admin

GET    /api/dashboard/analytics      admin
GET    /api/dashboard/me             member

GET    /api/plans                    admin
PATCH  /api/plans/:id                admin

GET    /api/users                    admin
POST   /api/users                    admin
PATCH  /api/users/:id                admin
DELETE /api/users/:id                admin

GET    /api/payment-methods          auth (members see label + details)
PATCH  /api/payment-methods/:id      admin

GET    /api/payments                 auth (own; all for admin)
POST   /api/payments                 member · multipart receipt
GET    /api/payments/:id/receipt     owner or admin
PATCH  /api/payments/:id/review      admin

GET    /api/events                   auth · SSE live updates
GET    /api/reminders/queue          admin
POST   /api/reminders/send           admin
GET    /api/webhooks/whatsapp        public · Meta verification
POST   /api/webhooks/whatsapp        public · Meta events
GET    /api/config                   admin
GET    /api/health                   public
```

## Rules

- Max 6 members per family plan, 47 total.
- Two admin and member roles; member endpoints are limited to the signed-in member's own plan.
- No public registration.
- Login: 12 attempts per 15 minutes; API: 1200 requests per 15 minutes.
- Passwords: bcrypt. Manager credentials and payment details: encrypted with `CREDENTIALS_KEY`.
- Receipts: JPG/PNG/WebP/PDF, max 4 MB, magic-byte checked, stored as database blobs in new deployments. Downloads require owner or admin auth.
- Payment method details/notes are visible to signed-in members so they always see current payment instructions.
- Live updates: `GET /api/events` is an authenticated SSE stream locally; on Vercel the client falls back to polling every 10 seconds. Method edits broadcast `payment-methods`; receipt uploads/reviews broadcast `payments`.
- Member WhatsApp buttons open `wa.me/<member-phone>` with a prefilled reminder, using the signed-in admin's WhatsApp Business app as sender.
- Admin **Send reminders** targets members without an approved receipt for the current month. Each family card also has a **Remind** button that sends only to eligible members in that family. With `WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`, messages go through Meta Cloud API; without them they are simulated and logged. Business-initiated messages need an approved one-variable template (`WHATSAPP_TEMPLATE_NAME`).
- UI language (English/Azerbaijani/Turkish) and theme are stored per browser. All static UI, dates, form labels, and API error codes are localized; member notes and payment details are user data and stay unchanged.

## Test

```bash
npm test
```

The suite (16 tests) covers auth, RBAC, admin profile/password changes, admin profile pictures, encryption, plan capacity, the 47-member limit, member creation, payment method editing, realtime method-change streaming, database-stored receipt uploads, owner/admin file access, approve/reject review, simulated payment reminders, and the WhatsApp webhook handshake.

## WhatsApp webhook

The public callback endpoint is:

```text
https://nudge-az.vercel.app/api/webhooks/whatsapp
```

Set `VERIFY_TOKEN` in Vercel to the same value you enter in Meta. Optionally set `WHATSAPP_APP_SECRET` to validate Meta's `X-Hub-Signature-256` header. Redeploy after adding environment variables. In Meta's App Dashboard, subscribe to the `messages` webhook field. The handler is in [`server/routes/whatsapp-webhook.js`](server/routes/whatsapp-webhook.js).
