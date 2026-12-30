ALTER TABLE customers ADD COLUMN phone TEXT;
ALTER TABLE customers ADD COLUMN total_orders INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN total_spent_minor INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN loyalty_tier TEXT NOT NULL DEFAULT 'Standard';
ALTER TABLE customers ADD COLUMN subscribed_updates INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN birthday TEXT;

ALTER TABLE passkey_user_handles RENAME TO passkey_user_handles_legacy;
CREATE TABLE passkey_user_handles (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  user_handle TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
INSERT INTO passkey_user_handles (customer_id,user_handle,created_at)
SELECT customer_id,user_handle,created_at FROM passkey_user_handles_legacy;
DROP TABLE passkey_user_handles_legacy;

ALTER TABLE passkey_credentials RENAME TO passkey_credentials_legacy;
CREATE TABLE passkey_credentials (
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
INSERT INTO passkey_credentials (
  credential_id,customer_id,user_handle,public_key,sign_count,transports_json,
  device_type,backed_up,credential_name,created_at,last_used_at,revoked_at
)
SELECT credential_id,customer_id,user_handle,public_key,sign_count,transports_json,
       device_type,backed_up,credential_name,created_at,last_used_at,revoked_at
FROM passkey_credentials_legacy;
DROP TABLE passkey_credentials_legacy;
CREATE INDEX idx_passkey_credentials_customer ON passkey_credentials(customer_id,revoked_at);
CREATE INDEX idx_passkey_credentials_user_handle ON passkey_credentials(user_handle,revoked_at);

ALTER TABLE passkey_rate_limits RENAME TO passkey_rate_limits_legacy;
CREATE TABLE passkey_rate_limits (
  bucket TEXT PRIMARY KEY,
  window_started_at TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0)
);
DROP TABLE passkey_rate_limits_legacy;
