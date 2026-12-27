-- Add the selected Printful delivery method to each paid order.
-- Existing orders remain Standard; the migration is recorded using the commerce DB convention.
ALTER TABLE orders ADD COLUMN shipping_method TEXT NOT NULL DEFAULT 'STANDARD';
INSERT INTO schema_migrations (version, description)
VALUES ('2026-12-27-001', 'Persist customer-selected Printful shipping method on orders');
