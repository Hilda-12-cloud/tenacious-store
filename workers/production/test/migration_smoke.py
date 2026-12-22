from pathlib import Path
import sqlite3

root = Path(__file__).resolve().parents[1]
migration = (root / "migrations" / "0001_verified_product_reviews.sql").read_text(encoding="utf-8")

db = sqlite3.connect(":memory:")
db.execute("PRAGMA foreign_keys=ON")
db.executescript("""
CREATE TABLE customers (id TEXT PRIMARY KEY);
CREATE TABLE orders (id TEXT PRIMARY KEY, customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE, status TEXT NOT NULL);
CREATE TABLE order_items (id TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE, product_name TEXT NOT NULL);
CREATE TABLE product_pricing (product_key TEXT PRIMARY KEY, product_name TEXT NOT NULL);
INSERT INTO customers(id) VALUES ('customer-1');
INSERT INTO orders(id,customer_id,status) VALUES ('order-1','customer-1','paid');
INSERT INTO order_items(id,order_id,product_name) VALUES ('item-1','order-1','Classic Dad Hat'),('item-2','order-1','Classic Dad Hat');
INSERT INTO product_pricing(product_key,product_name) VALUES ('16','Classic Dad Hat');
""")

db.executescript(migration)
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

assert db.execute("PRAGMA foreign_key_check").fetchall() == []
db.execute("DELETE FROM order_items WHERE id='item-1'")
assert db.execute("SELECT COUNT(*) FROM product_reviews").fetchone()[0] == 0
print("Verified reviews migration passed: product-key backfill, rating checks, one-review-per-item, and foreign-key cascade.")
