from pathlib import Path
import sqlite3

root = Path(__file__).resolve().parents[1]
migration = (root / "migrations" / "0001_verified_product_reviews.sql").read_text(encoding="utf-8")
recommendations_migration = (root / "migrations" / "0002_customer_recommendations.sql").read_text(encoding="utf-8")
maison_migration = (root / "migrations" / "0003_maison_taxonomy_pairings.sql").read_text(encoding="utf-8")
discovery_migration = (root / "migrations" / "0004_maison_discovery_passport.sql").read_text(encoding="utf-8")
shipping_migration = (root / "migrations" / "0005_orders_shipping_method.sql").read_text(encoding="utf-8")
marketing_consent_migration = (root / "migrations" / "0006_customer_marketing_consent.sql").read_text(encoding="utf-8")

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript("""
CREATE TABLE schema_migrations (version TEXT PRIMARY KEY, description TEXT NOT NULL);
CREATE TABLE customers (id TEXT PRIMARY KEY);
CREATE TABLE orders (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE, status TEXT NOT NULL);
CREATE TABLE order_items (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE, product_name TEXT NOT NULL);
CREATE TABLE product_pricing (product_key TEXT PRIMARY KEY, product_name TEXT NOT NULL);
CREATE TABLE concierge_ai_messages (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE, role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL);
INSERT INTO customers(id) VALUES ('customer-1');
INSERT INTO concierge_ai_messages(id,customer_id,role,content,created_at) VALUES ('message-1','customer-1','user','I would like a considered gift suggestion.','now');
INSERT INTO orders(id,customer_id,status) VALUES ('order-1','customer-1','paid');
INSERT INTO order_items(id,order_id,product_name) VALUES ('item-1','order-1','Classic Dad Hat'),('item-2','order-1','Classic Dad Hat');
INSERT INTO product_pricing(product_key,product_name) VALUES
('1','Embroidered Premium Sherpa Blanket'),
('2','Laptop Sleeve'),
('3','All-Over Print Recycled Unisex Hoodie'),
('4','Unisex Oversized Tie-Dye T-Shirt'),
('5','All-Over-Print Neck Gaiter'),
('6','Unisex Urban Sweatpants'),
('7','Organic Ribbed Beanie'),
('8','All-Over Print Large Tote Bag'),
('9','Travel Mug with Handle'),
('10','Women''s Columbia Fleece Vest'),
('11','Unisex Organic Raglan Sweatshirt'),
('12','Round Mouse Pad'),
('13','Toddler Pullover Fleece Hoodie'),
('14','Women''s Pajama Shorts'),
('15','Youth Cotton Crew Neck T-Shirt'),
('16','Classic Dad Hat'),
('17','Snap Case'),
('18','Recycled Long Sleeve Crop Top'),
('19','Recycled High-Waisted Bikini'),
('20','Men''s Rash Guard'),
('21','Women''s Rash Guard'),
('22','White Glossy Mug');
""")

db.executescript(migration)
db.executescript(recommendations_migration)
db.executescript(maison_migration)
db.executescript(discovery_migration)
db.executescript(shipping_migration)
db.executescript(marketing_consent_migration)
assert db.execute("SELECT shipping_method FROM orders WHERE id='order-1'").fetchone()[0] == "STANDARD"
db.execute("""
INSERT INTO customer_marketing_consent_events
(id,customer_id,email,consent_status,source,consent_text,consent_version,created_at)
VALUES ('consent-1','customer-1','customer@example.com','subscribed','checkout',
'I would like to receive Maison Tenacious news and exclusive updates by email. Optional. You can unsubscribe at any time.',
'2026-12-31-v1','now')
""")
assert db.execute("SELECT consent_status,source FROM customer_marketing_consent_events WHERE id='consent-1'").fetchone() == ("subscribed", "checkout")
assert db.execute("SELECT COUNT(*) FROM schema_migrations WHERE version='2026-12-27-001'").fetchone()[0] == 1
assert db.execute("SELECT COUNT(*) FROM maison_product_taxonomy").fetchone()[0] == 22
assert db.execute("SELECT COUNT(*) FROM maison_pairings WHERE active=1").fetchone()[0] == 3
assert db.execute("SELECT COUNT(*) FROM maison_pairing_items").fetchone()[0] == 6
pairing_defaults = dict(db.execute("SELECT product_key,default_color FROM maison_pairing_items").fetchall())
assert pairing_defaults == {"1": None, "12": None, "8": None, "16": "Black", "9": None, "22": None}, pairing_defaults
collection_counts = dict(db.execute("SELECT collection,COUNT(*) FROM maison_product_taxonomy GROUP BY collection").fetchall())
assert collection_counts == {"Maison Accessories": 6, "Maison Apparel": 12, "Maison Living": 4}, collection_counts
product_key = db.execute("SELECT product_key FROM order_items WHERE id='item-1'").fetchone()[0]
assert product_key == "16", f"historical exact-name product key was not backfilled: {product_key!r}"

db.execute("""
INSERT INTO product_reviews
(id,product_key,order_item_id,order_id,customer_id,rating,title,body,created_at,updated_at)
VALUES ('review-1','16','item-1','order-1','customer-1',5,'Excellent','The quality and finish exceeded my expectations.','now','now')
""")

try:
    db.execute("""
    INSERT INTO product_reviews
    (id,product_key,order_item_id,order_id,customer_id,rating,body,created_at,updated_at)
    VALUES ('review-2','16','item-1','order-1','customer-1',5,'A second review for the same item.','now','now')
    """)
    raise AssertionError("duplicate review for one order item was accepted")
except sqlite3.IntegrityError:
    pass

try:
    db.execute("""
    INSERT INTO product_reviews
    (id,product_key,order_item_id,order_id,customer_id,rating,body,created_at,updated_at)
    VALUES ('review-3','16','item-2','order-1','customer-1',6,'Invalid rating should fail the check.','now','now')
    """)
    raise AssertionError("rating outside 1-5 was accepted")
except sqlite3.IntegrityError:
    pass

db.execute("""
INSERT INTO customer_recommendations
(id,customer_id,product_key,source,request_type,context_message_id,reason,created_at)
VALUES ('recommendation-1','customer-1','16','concierge_ai','gift','message-1','Gift suggestion from Concierge','now')
""")
db.execute("DELETE FROM concierge_ai_messages WHERE id='message-1'")
assert db.execute("SELECT context_message_id FROM customer_recommendations WHERE id='recommendation-1'").fetchone()[0] is None
assert db.execute("PRAGMA foreign_key_check").fetchall() == []
db.execute("""
INSERT INTO maison_discovery_events(id,customer_id,event_type,reference_key,created_at)
VALUES ('discovery-1','customer-1','journal_read','atelier-journal-1','now')
""")
assert db.execute("SELECT COUNT(*) FROM maison_discovery_events WHERE customer_id='customer-1'").fetchone()[0] == 1
try:
    db.execute("""
    INSERT INTO maison_discovery_events(id,customer_id,event_type,reference_key,created_at)
    VALUES ('discovery-invalid','customer-1','purchase_reward','x','now')
    """)
    raise AssertionError("unsupported discovery event type was accepted")
except sqlite3.IntegrityError:
    pass

db.execute("DELETE FROM order_items WHERE id='item-1'")
assert db.execute("SELECT COUNT(*) FROM product_reviews").fetchone()[0] == 0
assert db.execute("SELECT COUNT(*) FROM maison_discovery_events").fetchone()[0] == 1
print("Commerce migrations passed: verified reviews, admin recommendation records, Maison taxonomy (22 products), three curated pairings, private discovery passport storage, additive Standard-default shipping-method migration, auditable marketing consent, and foreign-key cleanup.")
