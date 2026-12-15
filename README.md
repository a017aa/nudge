# Nudge

A small, private family subscription manager. An administrator manages family plans and member accounts; members sign in to view their plan, upload payment receipts, and track review status.

## Features

- Admin-created accounts with no public registration
- Family plan and seat management
- Member profile and payment receipt uploads
- Admin receipt review and approval workflow
- Live updates using SSE locally and polling on serverless deployments
- English, Azerbaijani, and Turkish UI
- Light and dark themes
- Optional WhatsApp Cloud API reminders

## Tech stack

- **Backend:** Node.js 22, Express 5
- **Database:** SQLite locally via libSQL; Turso in production
- **Frontend:** Vanilla JavaScript ES modules and HTML
- **Styling:** Tailwind CSS
- **Auth:** JWT and bcrypt
- **Deployment:** Vercel static frontend plus serverless API functions
- **Tests:** Node.js test runner

## Local development

```powershell
npm install
npm run build
npm run seed
npm start
```

The app runs at `http://127.0.0.1:3000`.

Before the first seed, copy `.env.example` to `.env` and fill in the required values. Never commit `.env`.

## Configuration

All configuration is through environment variables. See [`.env.example`](.env.example) for the full list.

For the first seed, set at least:

```env
JWT_SECRET=...
CREDENTIALS_KEY=...
ADMIN_NAME=...
ADMIN_EMAIL=...
ADMIN_PASSWORD=...
```

The application does not ship with a default admin password. If no admin exists and `ADMIN_EMAIL`/`ADMIN_PASSWORD` are missing, seeding stops with an error.

- Keep `CREDENTIALS_KEY` stable; changing it makes stored encrypted data unreadable.
- `DATABASE_URL` is optional locally. When omitted, a local SQLite file is used.
- For Vercel, set `DATABASE_URL` and `DATABASE_AUTH_TOKEN` to a hosted Turso database.
- Business secrets, tokens, local database files, and uploaded receipts belong in ignored files or environment variables — never in Git.

## WhatsApp webhook

The optional webhook endpoint is:

```text
https://<your-domain>/api/webhooks/whatsapp
```

Set `VERIFY_TOKEN` to the same value configured in Meta. Optionally set `WHATSAPP_APP_SECRET` to validate signed webhook requests.

## Security notes

- Only the administrator creates accounts.
- Passwords are hashed with bcrypt.
- Manager credentials and payment details are encrypted at rest.
- Receipts require authentication to download.
- `.env`, local databases, uploads, dependency folders, and Vercel artifacts are ignored by Git.
- Do not commit real customer data, account credentials, or access tokens.

## Tests

```bash
npm test
```

The suite covers authentication, role permissions, admin account changes, encryption, plan capacity limits, member management, receipt uploads and review, real-time updates, reminders, and the WhatsApp webhook handshake.
