CREATE TABLE IF NOT EXISTS customer_recommendations (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  product_key TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('concierge_ai','admin')),
  request_type TEXT,
  reason TEXT,
  context_message_id TEXT REFERENCES concierge_ai_messages(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','dismissed','purchased')),
  created_at TEXT NOT NULL,
  created_by_admin TEXT
);

CREATE INDEX IF NOT EXISTS idx_customer_recommendations_customer
  ON customer_recommendations(customer_id,created_at);
CREATE INDEX IF NOT EXISTS idx_customer_recommendations_product
  ON customer_recommendations(product_key,created_at);
