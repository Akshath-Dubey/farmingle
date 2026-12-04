import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { all, createEmbeddedDb, get, initDb, run, type Db } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { createReview, placeOrder, updateOrderStatus } from "@/lib/orders";
import { seed } from "@/lib/seed";
import type { Order, Product } from "@/lib/types";

/** Integration tests against an in-memory Postgres (PGlite), re-seeded before every test. */
let db: Db;
let consumerId: number;
let farmerA: number;
let farmerB: number;
let tomato: Product; // farmer A
let grapes: Product; // farmer A
let milk: Product; // farmer B

const ADDRESS = { address: "12 Test Street, Pune 411001", phone: "9876543210" };

const idOf = async (email: string) => (await get<{ id: number }>(db, "SELECT id FROM users WHERE email = $1", email))!.id;
const productNamed = async (name: string) => (await get<Product>(db, "SELECT * FROM products WHERE name = $1", name))!;
const stockOf = async (id: number) => (await get<{ stock: number }>(db, "SELECT stock FROM products WHERE id = $1", id))!.stock;
const orderCount = async () => (await get<{ n: number }>(db, "SELECT COUNT(*) AS n FROM orders"))!.n;

beforeAll(async () => {
  db = await createEmbeddedDb();
  await initDb(db);
}, 60_000);

beforeEach(async () => {
  await db.transaction(async (tx) => {
    await tx.query("TRUNCATE reviews, order_items, orders, products, farms, users RESTART IDENTITY CASCADE");
    await seed(tx);
  });
  consumerId = await idOf("consumer@farmingle.dev");
  farmerA = await idOf("ramesh@farmingle.dev");
  farmerB = await idOf("lakshmi@farmingle.dev");
  tomato = await productNamed("Tomatoes");
  grapes = await productNamed("Black Grapes");
  milk = await productNamed("A2 Cow Milk");
});

describe("placeOrder", () => {
  it("splits a multi-farm cart into one order per farmer and decrements stock", async () => {
    const res = await placeOrder(
      db,
      consumerId,
      [
        { productId: tomato.id, quantity: 3 },
        { productId: milk.id, quantity: 2 },
        { productId: grapes.id, quantity: 1 },
      ],
      ADDRESS,
    );
    expect(res.orderIds).toHaveLength(2);
    const orders = await all<Order>(db, "SELECT * FROM orders WHERE checkout_id = $1", res.checkoutId);
    expect(orders.map((o) => o.farmer_id).sort()).toEqual([farmerA, farmerB].sort());

    const a = orders.find((o) => o.farmer_id === farmerA)!;
    expect(a.subtotal_paise).toBe(tomato.price_paise * 3 + grapes.price_paise);
    expect(a.total_paise).toBe(a.subtotal_paise + a.delivery_fee_paise);
    expect(res.totalPaise).toBe(orders.reduce((s, o) => s + o.total_paise, 0));

    expect(await stockOf(tomato.id)).toBe(tomato.stock - 3);
    expect(await stockOf(milk.id)).toBe(milk.stock - 2);
  });

  it("uses database prices, never client prices", async () => {
    const res = await placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS);
    const item = await get<{ price_paise: number }>(
      db,
      "SELECT price_paise FROM order_items WHERE order_id = $1",
      res.orderIds[0],
    );
    expect(item!.price_paise).toBe(tomato.price_paise);
  });

  it("rejects orders exceeding stock and rolls back everything", async () => {
    const before = await orderCount();
    await expect(
      placeOrder(
        db,
        consumerId,
        [
          { productId: milk.id, quantity: 1 },
          { productId: tomato.id, quantity: tomato.stock + 1 },
        ],
        ADDRESS,
      ),
    ).rejects.toThrow(HttpError);
    expect(await orderCount()).toBe(before);
    expect(await stockOf(milk.id)).toBe(milk.stock);
  });

  it("rejects unlisted products and empty carts", async () => {
    await run(db, "UPDATE products SET active = 0 WHERE id = $1", tomato.id);
    await expect(placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS)).rejects.toThrow(
      /no longer available/,
    );
    await expect(placeOrder(db, consumerId, [], ADDRESS)).rejects.toThrow(/empty/);
  });
});

describe("updateOrderStatus", () => {
  it("lets the owning farmer advance the order", async () => {
    const { orderIds } = await placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS);
    const o = await updateOrderStatus(db, orderIds[0], { id: farmerA, role: "farmer" }, "accepted");
    expect(o.status).toBe("accepted");
  });

  it("forbids other farmers from touching the order", async () => {
    const { orderIds } = await placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS);
    await expect(updateOrderStatus(db, orderIds[0], { id: farmerB, role: "farmer" }, "accepted")).rejects.toThrow(
      /access/,
    );
  });

  it("restocks items when an order is cancelled", async () => {
    const { orderIds } = await placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 4 }], ADDRESS);
    expect(await stockOf(tomato.id)).toBe(tomato.stock - 4);
    await updateOrderStatus(db, orderIds[0], { id: consumerId, role: "consumer" }, "cancelled");
    expect(await stockOf(tomato.id)).toBe(tomato.stock);
  });

  it("prevents consumers cancelling after the farmer accepts", async () => {
    const { orderIds } = await placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS);
    await updateOrderStatus(db, orderIds[0], { id: farmerA, role: "farmer" }, "accepted");
    await expect(
      updateOrderStatus(db, orderIds[0], { id: consumerId, role: "consumer" }, "cancelled"),
    ).rejects.toThrow(/Cannot change/);
  });
});

describe("createReview", () => {
  it("requires a delivered purchase", async () => {
    await expect(createReview(db, consumerId, milk.id, 5, "")).rejects.toThrow(/after it has been delivered/);
  });

  it("allows one review per delivered product", async () => {
    // Seed data: grapes were delivered to the demo consumer but not yet reviewed.
    await createReview(db, consumerId, grapes.id, 4, "Sweet!");
    await expect(createReview(db, consumerId, grapes.id, 5, "again")).rejects.toThrow(/already reviewed/);
  });
});

describe("data layer", () => {
  it("returns plain numbers and ISO date strings", async () => {
    const p = await get<{ n: number; avg: number; created_at: string }>(
      db,
      `SELECT (SELECT COUNT(*) FROM products) AS n,
              (SELECT ROUND(AVG(rating), 1) FROM reviews) AS avg,
              (SELECT created_at FROM users LIMIT 1) AS created_at`,
    );
    expect(typeof p!.n).toBe("number");
    expect(typeof p!.avg).toBe("number");
    expect(p!.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("initDb is idempotent", async () => {
    await initDb(db);
    expect((await get<{ n: number }>(db, "SELECT COUNT(*) AS n FROM users"))!.n).toBe(5);
  });
});
