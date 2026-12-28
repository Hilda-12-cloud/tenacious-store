-- Persist the delivery method selected from Printful's live shipping rates.
-- Existing orders are Standard and retain their current totals and fulfilment records.
ALTER TABLE orders ADD COLUMN shipping_method TEXT NOT NULL DEFAULT 'STANDARD';
INSERT INTO schema_migrations (version, description)
VALUES ('2026-12-27-001', 'Persist customer-selected Printful shipping method on orders');
