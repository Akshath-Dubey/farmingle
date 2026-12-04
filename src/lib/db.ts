import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import { seed } from "./seed";

/**
 * SQLite via Node's built-in `node:sqlite` (Node >= 22.5).
 * Zero native dependencies, zero external services. The schema is created
 * and demo data seeded automatically on first connection.
 */

const SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('consumer','farmer','admin')),
  phone         TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farms (
  user_id   INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  farm_name TEXT NOT NULL,
  location  TEXT NOT NULL,
  bio       TEXT NOT NULL DEFAULT '',
  verified  INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  farmer_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_paise INTEGER NOT NULL CHECK (price_paise > 0),
  unit        TEXT NOT NULL,
  stock       INTEGER NOT NULL CHECK (stock >= 0),
  organic     INTEGER NOT NULL DEFAULT 0,
  emoji       TEXT NOT NULL DEFAULT '🥬',
  active      INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_products_farmer ON products(farmer_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

CREATE TABLE IF NOT EXISTS orders (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  checkout_id        TEXT NOT NULL,
  consumer_id        INTEGER NOT NULL REFERENCES users(id),
  farmer_id          INTEGER NOT NULL REFERENCES users(id),
  status             TEXT NOT NULL DEFAULT 'pending',
  subtotal_paise     INTEGER NOT NULL,
  delivery_fee_paise INTEGER NOT NULL,
  total_paise        INTEGER NOT NULL,
  address            TEXT NOT NULL,
  phone              TEXT NOT NULL,
  notes              TEXT NOT NULL DEFAULT '',
  payment_method     TEXT NOT NULL DEFAULT 'cod',
  created_at         TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_consumer ON orders(consumer_id);
CREATE INDEX IF NOT EXISTS idx_orders_farmer ON orders(farmer_id);

CREATE TABLE IF NOT EXISTS order_items (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id     INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INTEGER NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  unit         TEXT NOT NULL,
  emoji        TEXT NOT NULL,
  price_paise  INTEGER NOT NULL,
  quantity     INTEGER NOT NULL CHECK (quantity > 0)
);
CREATE INDEX IF NOT EXISTS idx_items_order ON order_items(order_id);

CREATE TABLE IF NOT EXISTS reviews (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id  INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  consumer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating      INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment     TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (product_id, consumer_id)
);
`;

export function openDatabase(file: string): DatabaseSync {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM users").get() as { n: number };
  if (n === 0 && process.env.SKIP_SEED !== "1") seed(db);
  return db;
}

const globalForDb = globalThis as unknown as { __farmingleDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  if (!globalForDb.__farmingleDb) {
    const file = process.env.DB_PATH ?? path.join(process.cwd(), "data", "farmingle.db");
    globalForDb.__farmingleDb = openDatabase(file);
  }
  return globalForDb.__farmingleDb;
}

type Param = string | number | bigint | null | Uint8Array;

/** Rows from node:sqlite have a null prototype; spread them into plain objects so they serialize to client components. */
export function all<T>(db: DatabaseSync, sql: string, ...params: Param[]): T[] {
  return db.prepare(sql).all(...params).map((r) => ({ ...r }) as T);
}

export function get<T>(db: DatabaseSync, sql: string, ...params: Param[]): T | undefined {
  const row = db.prepare(sql).get(...params);
  return row ? ({ ...row } as T) : undefined;
}

export function run(db: DatabaseSync, sql: string, ...params: Param[]) {
  return db.prepare(sql).run(...params);
}

export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
