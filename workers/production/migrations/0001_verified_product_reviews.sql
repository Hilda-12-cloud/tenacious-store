ALTER TABLE order_items ADD COLUMN product_key TEXT;

UPDATE order_items
SET product_key = (
  SELECT p.product_key
  FROM product_pricing p
  WHERE lower(trim(p.product_name)) = lower(trim(order_items.product_name))
  LIMIT 1
)
WHERE product_key IS NULL;

CREATE TABLE IF NOT EXISTS product_reviews (
  id TEXT PRIMARY KEY,
  product_key TEXT NOT NULL,
  order_item_id TEXT NOT NULL UNIQUE REFERENCES order_items(id) ON DELETE CASCADE,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL DEFAULT '' CHECK (length(title) <= 100),
  body TEXT NOT NULL CHECK (length(body) BETWEEN 20 AND 2000),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  verified_purchase INTEGER NOT NULL DEFAULT 1 CHECK (verified_purchase = 1),
  moderation_note TEXT,
  moderated_at TEXT,
  moderated_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_product_reviews_public
  ON product_reviews(product_key,status,verified_purchase,created_at);
CREATE INDEX IF NOT EXISTS idx_product_reviews_customer
  ON product_reviews(customer_id,created_at);
CREATE INDEX IF NOT EXISTS idx_product_reviews_moderation
  ON product_reviews(status,created_at);
