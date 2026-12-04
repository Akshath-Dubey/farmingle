import { randomUUID } from "node:crypto";
import { all, get, run, transaction, isUniqueViolation, type Db } from "./db";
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
 * product rows are locked while stock is checked, stock is decremented with a guarded
 * UPDATE, and the cart is split into one order per farmer.
 */
export async function placeOrder(
  db: Db,
  consumerId: number,
  cart: CartLine[],
  details: CheckoutDetails,
): Promise<PlacedOrders> {
  const lines = normalizeCart(cart);
  if (lines.length === 0) throw new HttpError(400, "Your cart is empty");

  return transaction(db, async (tx) => {
    // Lock in id order so concurrent checkouts cannot deadlock.
    const locked = await all<Product>(
      tx,
      "SELECT * FROM products WHERE id = ANY($1::int[]) ORDER BY id FOR UPDATE",
      lines.map((l) => l.productId),
    );
    const byId = new Map(locked.map((p) => [p.id, p]));

    const priced = lines.map(({ productId, quantity }) => {
      const p = byId.get(productId);
      if (!p || !p.active) throw new HttpError(404, `Product #${productId} is no longer available`);
      if (p.farmer_id === consumerId) throw new HttpError(400, "You cannot order your own produce");
      if (p.stock < quantity) throw new HttpError(409, `Only ${p.stock} ${p.unit} of ${p.name} left in stock`);
      return { product: p, quantity, farmerId: p.farmer_id };
    });

    const checkoutId = randomUUID();
    const orderIds: number[] = [];
    let totalPaise = 0;

    for (const [farmerId, group] of groupByFarmer(priced)) {
      const subtotal = group.reduce((s, l) => s + l.product.price_paise * l.quantity, 0);
      const fee = deliveryFee(subtotal);
      const { id: orderId } = (await get<{ id: number }>(
        tx,
        `INSERT INTO orders (checkout_id, consumer_id, farmer_id, subtotal_paise, delivery_fee_paise, total_paise, address, phone, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
        checkoutId,
        consumerId,
        farmerId,
        subtotal,
        fee,
        subtotal + fee,
        details.address,
        details.phone,
        details.notes ?? "",
      ))!;
      orderIds.push(orderId);
      totalPaise += subtotal + fee;

      for (const { product: p, quantity } of group) {
        await run(
          tx,
          `INSERT INTO order_items (order_id, product_id, product_name, unit, emoji, price_paise, quantity)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          orderId,
          p.id,
          p.name,
          p.unit,
          p.emoji,
          p.price_paise,
          quantity,
        );
        const dec = await run(
          tx,
          "UPDATE products SET stock = stock - $1 WHERE id = $2 AND stock >= $1",
          quantity,
          p.id,
        );
        if (dec.rowCount !== 1) throw new HttpError(409, `${p.name} just sold out`);
      }
    }

    return { checkoutId, orderIds, totalPaise };
  });
}

/** Move an order through its lifecycle, enforcing role-based transitions. Cancelling restocks items. */
export async function updateOrderStatus(
  db: Db,
  orderId: number,
  actor: { id: number; role: Role },
  to: OrderStatus,
): Promise<Order> {
  return transaction(db, async (tx) => {
    const order = await get<Order>(tx, "SELECT * FROM orders WHERE id = $1 FOR UPDATE", orderId);
    if (!order) throw new HttpError(404, "Order not found");

    const owns =
      (actor.role === "farmer" && order.farmer_id === actor.id) ||
      (actor.role === "consumer" && order.consumer_id === actor.id);
    if (!owns) throw new HttpError(403, "You do not have access to this order");

    if (!canTransition(order.status, to, actor.role))
      throw new HttpError(409, `Cannot change order from ${order.status} to ${to}`);

    const updated = (await get<Order>(
      tx,
      "UPDATE orders SET status = $1, updated_at = now() WHERE id = $2 RETURNING *",
      to,
      orderId,
    ))!;

    if (to === "cancelled") {
      await run(
        tx,
        `UPDATE products p SET stock = p.stock + i.qty
         FROM (SELECT product_id, SUM(quantity) AS qty FROM order_items WHERE order_id = $1 GROUP BY product_id) i
         WHERE p.id = i.product_id`,
        orderId,
      );
    }

    return updated;
  });
}

/** Consumers can review a product once, and only after an order containing it was delivered. */
export async function createReview(
  db: Db,
  consumerId: number,
  productId: number,
  rating: number,
  comment: string,
): Promise<void> {
  const purchased = await get(
    db,
    `SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id
     WHERE o.consumer_id = $1 AND i.product_id = $2 AND o.status = 'delivered' LIMIT 1`,
    consumerId,
    productId,
  );
  if (!purchased) throw new HttpError(403, "You can review a product after it has been delivered to you");

  try {
    await run(
      db,
      "INSERT INTO reviews (product_id, consumer_id, rating, comment) VALUES ($1, $2, $3, $4)",
      productId,
      consumerId,
      rating,
      comment,
    );
  } catch (err) {
    // The UNIQUE (product_id, consumer_id) constraint is the source of truth, even under races.
    if (isUniqueViolation(err)) throw new HttpError(409, "You have already reviewed this product");
    throw err;
  }
}
