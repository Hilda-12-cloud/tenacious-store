CREATE TABLE IF NOT EXISTS maison_product_taxonomy (
  product_key TEXT PRIMARY KEY REFERENCES product_pricing(product_key) ON DELETE CASCADE,
  collection TEXT NOT NULL CHECK (collection IN ('Maison Apparel','Maison Accessories','Maison Living')),
  edit TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_maison_taxonomy_collection
  ON maison_product_taxonomy(collection,display_order);

INSERT OR IGNORE INTO maison_product_taxonomy(product_key,collection,edit,display_order) VALUES
('1','Maison Living','The Living Edit',1),
('2','Maison Accessories','The Carry Edit',2),
('3','Maison Apparel','The Wardrobe Edit',3),
('4','Maison Apparel','The Wardrobe Edit',4),
('5','Maison Accessories','The Everyday Edit',5),
('6','Maison Apparel','The Wardrobe Edit',6),
('7','Maison Accessories','The Everyday Edit',7),
('8','Maison Accessories','The Carry Edit',8),
('9','Maison Living','The Table Edit',9),
('10','Maison Apparel','The Wardrobe Edit',10),
('11','Maison Apparel','The Wardrobe Edit',11),
('12','Maison Living','The Everyday Edit',12),
('13','Maison Apparel','The Kids Edit',13),
('14','Maison Apparel','The Living Edit',14),
('15','Maison Apparel','The Kids Edit',15),
('16','Maison Accessories','The Everyday Edit',16),
('17','Maison Accessories','The Everyday Edit',17),
('18','Maison Apparel','The Wardrobe Edit',18),
('19','Maison Apparel','The Swim Edit',19),
('20','Maison Apparel','The Swim Edit',20),
('21','Maison Apparel','The Swim Edit',21),
('22','Maison Living','The Table Edit',22);

CREATE TABLE IF NOT EXISTS maison_pairings (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  collection TEXT NOT NULL CHECK (collection IN ('Maison Apparel','Maison Accessories','Maison Living')),
  display_order INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS maison_pairing_items (
  id TEXT PRIMARY KEY,
  pairing_id TEXT NOT NULL REFERENCES maison_pairings(id) ON DELETE CASCADE,
  product_key TEXT NOT NULL REFERENCES maison_product_taxonomy(product_key) ON DELETE RESTRICT,
  display_order INTEGER NOT NULL DEFAULT 0,
  default_color TEXT,
  default_size TEXT,
  UNIQUE(pairing_id,product_key)
);

CREATE INDEX IF NOT EXISTS idx_maison_pairing_items_order
  ON maison_pairing_items(pairing_id,display_order);

INSERT OR IGNORE INTO maison_pairings(id,slug,title,description,collection,display_order,active) VALUES
('living-ritual','living-ritual','The Living Ritual','A softer setting for slower moments: a tactile home accent paired with a considered desk essential.','Maison Living',1,1),
('daily-carry','daily-carry','The Daily Carry','Made to move with you: an everyday carryall and a relaxed finishing piece for the journey.','Maison Accessories',2,1),
('table-ritual','table-ritual','The Table Ritual','A considered daily ritual: a handled travel mug alongside a classic glossy mug for home and away.','Maison Living',3,1);

INSERT OR IGNORE INTO maison_pairing_items(id,pairing_id,product_key,display_order,default_color,default_size) VALUES
('living-ritual-1','living-ritual','1',1,'Black','One Size'),
('living-ritual-12','living-ritual','12',2,'Black','One Size'),
('daily-carry-8','daily-carry','8',1,'Black','One Size'),
('daily-carry-16','daily-carry','16',2,'Black','One Size'),
('table-ritual-9','table-ritual','9',1,'White','25 oz'),
('table-ritual-22','table-ritual','22',2,'White','11 oz');
