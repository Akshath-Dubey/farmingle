import { beforeEach, describe, expect, it } from "vitest";
import type { DatabaseSync } from "node:sqlite";
import { all, get, openDatabase } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { createReview, placeOrder, updateOrderStatus } from "@/lib/orders";
import type { Order, Product } from "@/lib/types";

/** Integration tests against a fresh in-memory SQLite database seeded with demo data. */
let db: DatabaseSync;
let consumerId: number;
let farmerA: number;
let farmerB: number;
let tomato: Product; // farmer A
let grapes: Product; // farmer A
let milk: Product; // farmer B

const ADDRESS = { address: "12 Test Street, Pune 411001", phone: "9876543210" };

beforeEach(() => {
  db = openDatabase(":memory:");
  consumerId = get<{ id: number }>(db, "SELECT id FROM users WHERE email = 'consumer@farmingle.dev'")!.id;
  farmerA = get<{ id: number }>(db, "SELECT id FROM users WHERE email = 'ramesh@farmingle.dev'")!.id;
  farmerB = get<{ id: number }>(db, "SELECT id FROM users WHERE email = 'lakshmi@farmingle.dev'")!.id;
  tomato = get<Product>(db, "SELECT * FROM products WHERE name = 'Tomatoes'")!;
  grapes = get<Product>(db, "SELECT * FROM products WHERE name = 'Black Grapes'")!;
  milk = get<Product>(db, "SELECT * FROM products WHERE name = 'A2 Cow Milk'")!;
});

const stockOf = (id: number) => get<{ stock: number }>(db, "SELECT stock FROM products WHERE id = ?", id)!.stock;

describe("placeOrder", () => {
  it("splits a multi-farm cart into one order per farmer and decrements stock", () => {
    const res = placeOrder(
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
    const orders = all<Order>(db, "SELECT * FROM orders WHERE checkout_id = ?", res.checkoutId);
    expect(orders.map((o) => o.farmer_id).sort()).toEqual([farmerA, farmerB].sort());

    const a = orders.find((o) => o.farmer_id === farmerA)!;
    expect(a.subtotal_paise).toBe(tomato.price_paise * 3 + grapes.price_paise);
    expect(a.total_paise).toBe(a.subtotal_paise + a.delivery_fee_paise);
    expect(res.totalPaise).toBe(orders.reduce((s, o) => s + o.total_paise, 0));

    expect(stockOf(tomato.id)).toBe(tomato.stock - 3);
    expect(stockOf(milk.id)).toBe(milk.stock - 2);
  });

  it("uses database prices, never client prices", () => {
    const res = placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS);
    const item = get<{ price_paise: number }>(db, "SELECT price_paise FROM order_items WHERE order_id = ?", res.orderIds[0])!;
    expect(item.price_paise).toBe(tomato.price_paise);
  });

  it("rejects orders exceeding stock and rolls back everything", () => {
    const before = get<{ n: number }>(db, "SELECT COUNT(*) AS n FROM orders")!.n;
    expect(() =>
      placeOrder(
        db,
        consumerId,
        [
          { productId: milk.id, quantity: 1 },
          { productId: tomato.id, quantity: tomato.stock + 1 },
        ],
        ADDRESS,
      ),
    ).toThrow(HttpError);
    expect(get<{ n: number }>(db, "SELECT COUNT(*) AS n FROM orders")!.n).toBe(before);
    expect(stockOf(milk.id)).toBe(milk.stock);
  });

  it("rejects unlisted products and empty carts", () => {
    db.prepare("UPDATE products SET active = 0 WHERE id = ?").run(tomato.id);
    expect(() => placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS)).toThrow(/no longer available/);
    expect(() => placeOrder(db, consumerId, [], ADDRESS)).toThrow(/empty/);
  });
});

describe("updateOrderStatus", () => {
  it("lets the owning farmer advance the order", () => {
    const { orderIds } = placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS);
    const o = updateOrderStatus(db, orderIds[0], { id: farmerA, role: "farmer" }, "accepted");
    expect(o.status).toBe("accepted");
  });

  it("forbids other farmers from touching the order", () => {
    const { orderIds } = placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS);
    expect(() => updateOrderStatus(db, orderIds[0], { id: farmerB, role: "farmer" }, "accepted")).toThrow(/access/);
  });

  it("restocks items when an order is cancelled", () => {
    const { orderIds } = placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 4 }], ADDRESS);
    expect(stockOf(tomato.id)).toBe(tomato.stock - 4);
    updateOrderStatus(db, orderIds[0], { id: consumerId, role: "consumer" }, "cancelled");
    expect(stockOf(tomato.id)).toBe(tomato.stock);
  });

  it("prevents consumers cancelling after the farmer accepts", () => {
    const { orderIds } = placeOrder(db, consumerId, [{ productId: tomato.id, quantity: 1 }], ADDRESS);
    updateOrderStatus(db, orderIds[0], { id: farmerA, role: "farmer" }, "accepted");
    expect(() => updateOrderStatus(db, orderIds[0], { id: consumerId, role: "consumer" }, "cancelled")).toThrow(/Cannot change/);
  });
});

describe("createReview", () => {
  it("requires a delivered purchase", () => {
    expect(() => createReview(db, consumerId, milk.id, 5, "")).toThrow(/after it has been delivered/);
  });

  it("allows one review per delivered product", () => {
    // Seed data: grapes were delivered to the demo consumer but not yet reviewed.
    createReview(db, consumerId, grapes.id, 4, "Sweet!");
    expect(() => createReview(db, consumerId, grapes.id, 5, "again")).toThrow(/already reviewed/);
  });
});
