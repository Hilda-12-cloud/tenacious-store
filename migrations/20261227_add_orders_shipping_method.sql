-- Preserve existing orders as Standard while allowing future orders to store the customer-selected live Printful method.
ALTER TABLE orders ADD COLUMN shipping_method TEXT NOT NULL DEFAULT 'STANDARD';
