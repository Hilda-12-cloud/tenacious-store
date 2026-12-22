from pathlib import Path
import sqlite3

root = Path(__file__).resolve().parents[1]
migration = (root / "migrations" / "0001_verified_product_reviews.sql").read_text(encoding="utf-8")
recommendations_migration = (root / "migrations" / "0002_customer_recommendations.sql").read_text(encoding="utf-8")

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript("""
CREATE TABLE customers (id TEXT PRIMARY KEY);
CREATE TABLE orders (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE, status TEXT NOT NULL);
CREATE TABLE order_items (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE, product_name TEXT NOT NULL);
CREATE TABLE product_pricing (product_key TEXT PRIMARY KEY, product_name TEXT NOT NULL);
CREATE TABLE concierge_ai_messages (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE, role TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL);
INSERT INTO customers(id) VALUES ('customer-1');
INSERT INTO concierge_ai_messages(id,customer_id,role,content,created_at) VALUES ('message-1','customer-1','user','I would like a considered gift suggestion.','now');
INSERT INTO orders(id,customer_id,status) VALUES ('order-1','customer-1','paid');
INSERT INTO order_items(id,order_id,product_name) VALUES ('item-1','order-1','Classic Dad Hat'),('item-2','order-1','Classic Dad Hat');
INSERT INTO product_pricing(product_key,product_name) VALUES ('16','Classic Dad Hat');
""")

db.executescript(migration)
db.executescript(recommendations_migration)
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
db.execute("DELETE FROM order_items WHERE id='item-1'")
assert db.execute("SELECT COUNT(*) FROM product_reviews").fetchone()[0] == 0
print("Commerce migrations passed: verified-review backfill/constraints, admin recommendation records, and foreign-key cleanup.")
