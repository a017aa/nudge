CREATE TABLE IF NOT EXISTS plans (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  name                  TEXT NOT NULL UNIQUE COLLATE NOCASE,
  manager_email         TEXT,
  manager_password_enc  TEXT,
  created_at            TEXT NOT NULL,
  updated_at            TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name      TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  role           TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  plan_id        INTEGER REFERENCES plans(id) ON DELETE RESTRICT,
  token_version  INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  CHECK ((role = 'admin' AND plan_id IS NULL) OR (role = 'member' AND plan_id IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS payment_methods (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  label       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  details_enc TEXT,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method         TEXT NOT NULL,
  note           TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_note     TEXT NOT NULL DEFAULT '',
  file_url       TEXT NOT NULL,
  file_data      BLOB,
  storage_key    TEXT NOT NULL UNIQUE,
  original_name  TEXT NOT NULL,
  mime_type      TEXT NOT NULL,
  size_bytes     INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256         TEXT NOT NULL,
  created_at     TEXT NOT NULL,
  reviewed_at    TEXT,
  reviewed_by    INTEGER REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS admin_avatars (
  user_id    INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mime_type  TEXT NOT NULL,
  image      BLOB NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reminder_logs (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status              TEXT NOT NULL CHECK (status IN ('sent', 'simulated', 'failed')),
  provider            TEXT NOT NULL,
  message             TEXT NOT NULL,
  provider_message_id TEXT,
  error_message       TEXT,
  sent_by             INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at          TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reminders_user ON reminder_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_created ON reminder_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_users_plan ON users(plan_id);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments(status);

-- Enforce 6 members per plan and 47 members total at the database layer.
CREATE TRIGGER IF NOT EXISTS trg_plan_capacity_insert
BEFORE INSERT ON users
WHEN NEW.role = 'member'
 AND (SELECT COUNT(*) FROM users WHERE role = 'member' AND plan_id = NEW.plan_id) >= 6
BEGIN
  SELECT RAISE(ABORT, 'PLAN_CAPACITY');
END;

CREATE TRIGGER IF NOT EXISTS trg_plan_capacity_update
BEFORE UPDATE OF plan_id ON users
WHEN NEW.role = 'member' AND NEW.plan_id IS NOT OLD.plan_id
 AND (SELECT COUNT(*) FROM users WHERE role = 'member' AND plan_id = NEW.plan_id) >= 6
BEGIN
  SELECT RAISE(ABORT, 'PLAN_CAPACITY');
END;

CREATE TRIGGER IF NOT EXISTS trg_member_limit_insert
BEFORE INSERT ON users
WHEN NEW.role = 'member'
 AND (SELECT COUNT(*) FROM users WHERE role = 'member') >= 47
BEGIN
  SELECT RAISE(ABORT, 'MEMBER_LIMIT');
END;
