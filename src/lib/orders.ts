import type { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { all, get, run, transaction } from "./db";
import { HttpError } from "./errors";
import { canTransition, deliveryFee, groupByFarmer, normalizeCart, type CartLine } from "./order-logic";
import type { Order, OrderStatus, Product, Role } from "./types";

export interface CheckoutDetails {
  address: string;
  phone: string;
  notes?: string;
}

export interface PlacedOrders {
  checkoutId: string;
  orderIds: number[];
  totalPaise: number;
}

/**
 * Place a checkout atomically. Prices always come from the database (never the client),
 * stock is decremented with a guarded UPDATE, and the cart is split into one order per farmer.
 */
export function placeOrder(
  db: DatabaseSync,
  consumerId: number,
  cart: CartLine[],
  details: CheckoutDetails,
): PlacedOrders {
  const lines = normalizeCart(cart);
  if (lines.length === 0) throw new HttpError(400, "Your cart is empty");

  return transaction(db, () => {
    const priced = lines.map(({ productId, quantity }) => {
      const p = get<Product>(db, "SELECT * FROM products WHERE id = ?", productId);
      if (!p || !p.active) throw new HttpError(404, `Product #${productId} is no longer available`);
      if (p.farmer_id === consumerId) throw new HttpError(400, "You cannot order your own produce");
      if (p.stock < quantity)
        throw new HttpError(409, `Only ${p.stock} ${p.unit} of ${p.name} left in stock`);
      return { product: p, quantity, farmerId: p.farmer_id };
    });

    const checkoutId = randomUUID();
    const orderIds: number[] = [];
    let totalPaise = 0;

    for (const [farmerId, group] of groupByFarmer(priced)) {
      const subtotal = group.reduce((s, l) => s + l.product.price_paise * l.quantity, 0);
      const fee = deliveryFee(subtotal);
      const res = run(
        db,
        `INSERT INTO orders (checkout_id, consumer_id, farmer_id, subtotal_paise, delivery_fee_paise, total_paise, address, phone, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        checkoutId,
        consumerId,
        farmerId,
        subtotal,
        fee,
        subtotal + fee,
        details.address,
        details.phone,
        details.notes ?? "",
      );
      const orderId = Number(res.lastInsertRowid);
      orderIds.push(orderId);
      totalPaise += subtotal + fee;

      for (const { product: p, quantity } of group) {
        run(
          db,
          `INSERT INTO order_items (order_id, product_id, product_name, unit, emoji, price_paise, quantity)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          orderId,
          p.id,
          p.name,
          p.unit,
          p.emoji,
          p.price_paise,
          quantity,
        );
        const dec = run(
          db,
          "UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?",
          quantity,
          p.id,
          quantity,
        );
        if (dec.changes !== 1) throw new HttpError(409, `${p.name} just sold out`);
      }
    }

    return { checkoutId, orderIds, totalPaise };
  });
}

/** Move an order through its lifecycle, enforcing role-based transitions. Cancelling restocks items. */
export function updateOrderStatus(
  db: DatabaseSync,
  orderId: number,
  actor: { id: number; role: Role },
  to: OrderStatus,
): Order {
  return transaction(db, () => {
    const order = get<Order>(db, "SELECT * FROM orders WHERE id = ?", orderId);
    if (!order) throw new HttpError(404, "Order not found");

    const owns =
      (actor.role === "farmer" && order.farmer_id === actor.id) ||
      (actor.role === "consumer" && order.consumer_id === actor.id);
    if (!owns) throw new HttpError(403, "You do not have access to this order");

    if (!canTransition(order.status, to, actor.role))
      throw new HttpError(409, `Cannot change order from ${order.status} to ${to}`);

    run(db, "UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?", to, orderId);

    if (to === "cancelled") {
      const items = all<{ product_id: number; quantity: number }>(
        db,
        "SELECT product_id, quantity FROM order_items WHERE order_id = ?",
        orderId,
      );
      for (const i of items)
        run(db, "UPDATE products SET stock = stock + ? WHERE id = ?", i.quantity, i.product_id);
    }

    return get<Order>(db, "SELECT * FROM orders WHERE id = ?", orderId)!;
  });
}

/** Consumers can review a product once, and only after an order containing it was delivered. */
export function createReview(
  db: DatabaseSync,
  consumerId: number,
  productId: number,
  rating: number,
  comment: string,
) {
  const purchased = get(
    db,
    `SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id
     WHERE o.consumer_id = ? AND i.product_id = ? AND o.status = 'delivered' LIMIT 1`,
    consumerId,
    productId,
  );
  if (!purchased) throw new HttpError(403, "You can review a product after it has been delivered to you");

  const existing = get(db, "SELECT 1 FROM reviews WHERE product_id = ? AND consumer_id = ?", productId, consumerId);
  if (existing) throw new HttpError(409, "You have already reviewed this product");

  run(
    db,
    "INSERT INTO reviews (product_id, consumer_id, rating, comment) VALUES (?, ?, ?, ?)",
    productId,
    consumerId,
    rating,
    comment,
  );
}
