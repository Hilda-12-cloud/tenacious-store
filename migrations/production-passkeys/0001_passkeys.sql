-- Maison Tenacious production passkeys — additive schema only.
-- REVIEW REQUIRED: do not apply to production until the customer table/key and
-- backup/restore procedure have been verified against the live D1 schema.
-- This migration intentionally does not modify customers, sessions, orders,
-- payments, products, or existing authentication records.

CREATE TABLE IF NOT EXISTS passkey_user_handles (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  user_handle TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS passkey_credentials (
  credential_id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  user_handle TEXT NOT NULL,
  public_key TEXT NOT NULL,
  sign_count INTEGER NOT NULL DEFAULT 0 CHECK (sign_count >= 0),
  transports_json TEXT NOT NULL DEFAULT '[]',
  device_type TEXT,
  backed_up INTEGER NOT NULL DEFAULT 0 CHECK (backed_up IN (0,1)),
  credential_name TEXT,
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_passkey_credentials_customer
  ON passkey_credentials(customer_id, revoked_at);
CREATE INDEX IF NOT EXISTS idx_passkey_credentials_user_handle
  ON passkey_credentials(user_handle, revoked_at);

CREATE TABLE IF NOT EXISTS passkey_challenges (
  id TEXT PRIMARY KEY,
  challenge TEXT NOT NULL UNIQUE,
  customer_id TEXT,
  credential_id TEXT,
  purpose TEXT NOT NULL CHECK (purpose IN ('registration','authentication')),
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_passkey_challenges_expiry
  ON passkey_challenges(expires_at, consumed_at);
CREATE INDEX IF NOT EXISTS idx_passkey_challenges_customer
  ON passkey_challenges(customer_id, purpose);

CREATE TABLE IF NOT EXISTS passkey_audit_events (
  id TEXT PRIMARY KEY,
  customer_id TEXT,
  event_type TEXT NOT NULL,
  credential_id TEXT,
  created_at TEXT NOT NULL,
  metadata_json TEXT
);

CREATE TABLE IF NOT EXISTS passkey_rate_limits (
  bucket TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0)
);
