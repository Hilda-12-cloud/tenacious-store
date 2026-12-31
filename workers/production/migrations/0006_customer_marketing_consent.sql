-- Record explicit marketing choices without treating transactional checkout email as marketing consent.
CREATE TABLE IF NOT EXISTS customer_marketing_consent_events (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  consent_status TEXT NOT NULL CHECK (consent_status IN ('subscribed', 'unsubscribed')),
  source TEXT NOT NULL CHECK (source IN ('checkout', 'account_preferences', 'admin')),
  consent_text TEXT,
  consent_version TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_customer_marketing_consent_events_customer
  ON customer_marketing_consent_events(customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_customer_marketing_consent_events_email
  ON customer_marketing_consent_events(email, created_at DESC);
