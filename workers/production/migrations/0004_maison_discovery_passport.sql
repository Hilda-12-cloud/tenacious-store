-- Maison Passport discovery record.
-- Discovery stamps are private account history only: they award no growth points,
-- do not change VIP/loyalty status, and never create discounts or reward codes.
CREATE TABLE IF NOT EXISTS maison_discovery_events (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN (
      'journal_read',
      'collection_explored',
      'category_explored',
      'preview_interest',
      'design_story_read'
    )
  ),
  reference_key TEXT NOT NULL DEFAULT '' CHECK (length(reference_key) <= 120),
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_maison_discovery_customer_recent
  ON maison_discovery_events(customer_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_maison_discovery_customer_type
  ON maison_discovery_events(customer_id, event_type, created_at DESC);
