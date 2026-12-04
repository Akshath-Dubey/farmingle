import { all, get, getDb } from "./db";
import type { Farm, Order, OrderItem, OrderWithDetails, Product, ProductWithFarm, Review } from "./types";

const PRODUCT_WITH_FARM = `
  SELECT p.*, f.farm_name, f.location, f.verified,
         (SELECT ROUND(AVG(rating), 1) FROM reviews r WHERE r.product_id = p.id) AS avg_rating,
         (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id) AS review_count
  FROM products p JOIN farms f ON f.user_id = p.farmer_id`;

export interface ProductFilters {
  q?: string;
  category?: string;
  organic?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "rating";
  farmerId?: number;
  limit?: number;
}

/** Escape LIKE wildcards so user input is matched literally. */
const likePattern = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

export async function listProducts(filters: ProductFilters = {}): Promise<ProductWithFarm[]> {
  const where = ["p.active = 1"];
  const params: (string | number)[] = [];
  const param = (v: string | number) => {
    params.push(v);
    return `$${params.length}`;
  };
  if (filters.q) {
    const like = param(likePattern(filters.q));
    where.push(`(p.name ILIKE ${like} OR p.description ILIKE ${like} OR f.farm_name ILIKE ${like})`);
  }
  if (filters.category) where.push(`p.category = ${param(filters.category)}`);
  if (filters.organic) where.push("p.organic = 1");
  if (filters.farmerId) where.push(`p.farmer_id = ${param(filters.farmerId)}`);
  const order = {
    newest: "p.created_at DESC, p.id DESC",
    price_asc: "p.price_paise ASC, p.id",
    price_desc: "p.price_paise DESC, p.id",
    rating: "avg_rating DESC NULLS LAST, review_count DESC, p.id",
  }[filters.sort ?? "newest"];
  const limit = filters.limit ? ` LIMIT ${param(Math.floor(filters.limit))}` : "";
  // The outer query lets ORDER BY use the computed rating columns.
  return all<ProductWithFarm>(
    await getDb(),
    `SELECT * FROM (${PRODUCT_WITH_FARM} WHERE ${where.join(" AND ")}) p
     ORDER BY p.stock = 0, ${order}${limit}`,
    ...params,
  );
}

export async function getProduct(id: number): Promise<ProductWithFarm | undefined> {
  return get<ProductWithFarm>(await getDb(), `${PRODUCT_WITH_FARM} WHERE p.id = $1`, id);
}

export async function getProductReviews(productId: number): Promise<Review[]> {
  return all<Review>(
    await getDb(),
    `SELECT r.*, u.name AS consumer_name FROM reviews r JOIN users u ON u.id = r.consumer_id
     WHERE r.product_id = $1 ORDER BY r.created_at DESC`,
    productId,
  );
}

export async function canReview(consumerId: number, productId: number): Promise<boolean> {
  const row = await get<{ ok: boolean }>(
    await getDb(),
    `SELECT EXISTS (
              SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id
              WHERE o.consumer_id = $1 AND i.product_id = $2 AND o.status = 'delivered')
            AND NOT EXISTS (SELECT 1 FROM reviews WHERE consumer_id = $1 AND product_id = $2) AS ok`,
    consumerId,
    productId,
  );
  return Boolean(row?.ok);
}

export async function listFarms(): Promise<Farm[]> {
  return all<Farm>(
    await getDb(),
    `SELECT f.*, u.name AS farmer_name,
            (SELECT COUNT(*) FROM products p WHERE p.farmer_id = f.user_id AND p.active = 1) AS product_count
     FROM farms f JOIN users u ON u.id = f.user_id ORDER BY f.verified DESC, f.farm_name`,
  );
}

export async function getFarm(userId: number): Promise<(Farm & { phone: string | null }) | undefined> {
  return get(
    await getDb(),
    `SELECT f.*, u.name AS farmer_name, u.phone FROM farms f JOIN users u ON u.id = f.user_id WHERE f.user_id = $1`,
    userId,
  );
}

export async function farmerProducts(farmerId: number): Promise<Product[]> {
  return all<Product>(
    await getDb(),
    "SELECT * FROM products WHERE farmer_id = $1 ORDER BY active DESC, created_at DESC, id DESC",
    farmerId,
  );
}

type OrderRow = Order & { farm_name: string; consumer_name: string };

async function withDetails(orders: OrderRow[]): Promise<OrderWithDetails[]> {
  if (orders.length === 0) return [];
  const items = await all<OrderItem>(
    await getDb(),
    "SELECT * FROM order_items WHERE order_id = ANY($1::int[]) ORDER BY id",
    orders.map((o) => o.id),
  );
  return orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) }));
}

const ORDER_SELECT = `
  SELECT o.*, f.farm_name, u.name AS consumer_name
  FROM orders o JOIN farms f ON f.user_id = o.farmer_id JOIN users u ON u.id = o.consumer_id`;

export async function consumerOrders(consumerId: number): Promise<OrderWithDetails[]> {
  return withDetails(
    await all<OrderRow>(
      await getDb(),
      `${ORDER_SELECT} WHERE o.consumer_id = $1 ORDER BY o.created_at DESC, o.id DESC`,
      consumerId,
    ),
  );
}

export async function farmerOrders(farmerId: number): Promise<OrderWithDetails[]> {
  return withDetails(
    await all<OrderRow>(
      await getDb(),
      `${ORDER_SELECT} WHERE o.farmer_id = $1
       ORDER BY CASE o.status WHEN 'pending' THEN 0 WHEN 'accepted' THEN 1 WHEN 'packed' THEN 2
                WHEN 'out_for_delivery' THEN 3 ELSE 4 END, o.created_at DESC, o.id DESC`,
      farmerId,
    ),
  );
}

export async function farmerStats(farmerId: number) {
  const db = await getDb();
  const [s, low, top] = await Promise.all([
    get<{ revenue: number; delivered: number; open: number; total: number }>(
      db,
      `SELECT COALESCE(SUM(CASE WHEN status = 'delivered' THEN subtotal_paise END), 0) AS revenue,
              COUNT(CASE WHEN status = 'delivered' THEN 1 END) AS delivered,
              COUNT(CASE WHEN status IN ('pending','accepted','packed','out_for_delivery') THEN 1 END) AS open,
              COUNT(*) AS total
       FROM orders WHERE farmer_id = $1`,
      farmerId,
    ),
    get<{ n: number }>(
      db,
      "SELECT COUNT(*) AS n FROM products WHERE farmer_id = $1 AND active = 1 AND stock < 10",
      farmerId,
    ),
    all<{ product_name: string; emoji: string; qty: number; revenue: number }>(
      db,
      `SELECT MAX(i.product_name) AS product_name, MAX(i.emoji) AS emoji,
              SUM(i.quantity) AS qty, SUM(i.quantity * i.price_paise) AS revenue
       FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE o.farmer_id = $1 AND o.status != 'cancelled'
       GROUP BY i.product_id ORDER BY revenue DESC LIMIT 5`,
      farmerId,
    ),
  ]);
  return { ...s!, lowStock: low!.n, top };
}

export async function adminStats() {
  return (await get<{
    consumers: number;
    farmers: number;
    products: number;
    orders: number;
    gmv: number;
    pending_farms: number;
  }>(
    await getDb(),
    `SELECT (SELECT COUNT(*) FROM users WHERE role = 'consumer') AS consumers,
            (SELECT COUNT(*) FROM users WHERE role = 'farmer') AS farmers,
            (SELECT COUNT(*) FROM products WHERE active = 1) AS products,
            (SELECT COUNT(*) FROM orders) AS orders,
            (SELECT COALESCE(SUM(total_paise), 0) FROM orders WHERE status != 'cancelled') AS gmv,
            (SELECT COUNT(*) FROM farms WHERE verified = 0) AS pending_farms`,
  ))!;
}

export async function recentOrders(limit = 10): Promise<OrderRow[]> {
  return all(await getDb(), `${ORDER_SELECT} ORDER BY o.created_at DESC, o.id DESC LIMIT $1`, limit);
}

export async function listUsers(limit = 100) {
  return all<{ id: number; name: string; email: string; role: string; created_at: string }>(
    await getDb(),
    "SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC, id DESC LIMIT $1",
    limit,
  );
}
