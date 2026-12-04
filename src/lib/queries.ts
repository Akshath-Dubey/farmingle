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

export function listProducts(filters: ProductFilters = {}): ProductWithFarm[] {
  const where = ["p.active = 1"];
  const params: (string | number)[] = [];
  if (filters.q) {
    where.push("(p.name LIKE ? OR p.description LIKE ? OR f.farm_name LIKE ?)");
    const like = `%${filters.q}%`;
    params.push(like, like, like);
  }
  if (filters.category) {
    where.push("p.category = ?");
    params.push(filters.category);
  }
  if (filters.organic) where.push("p.organic = 1");
  if (filters.farmerId) {
    where.push("p.farmer_id = ?");
    params.push(filters.farmerId);
  }
  const order = {
    newest: "p.created_at DESC, p.id DESC",
    price_asc: "p.price_paise ASC",
    price_desc: "p.price_paise DESC",
    rating: "avg_rating IS NULL, avg_rating DESC, review_count DESC",
  }[filters.sort ?? "newest"];
  const limit = filters.limit ? ` LIMIT ${Math.floor(filters.limit)}` : "";
  return all<ProductWithFarm>(
    getDb(),
    `${PRODUCT_WITH_FARM} WHERE ${where.join(" AND ")} ORDER BY p.stock = 0, ${order}${limit}`,
    ...params,
  );
}

export function getProduct(id: number): ProductWithFarm | undefined {
  return get<ProductWithFarm>(getDb(), `${PRODUCT_WITH_FARM} WHERE p.id = ?`, id);
}

export function getProductReviews(productId: number): Review[] {
  return all<Review>(
    getDb(),
    `SELECT r.*, u.name AS consumer_name FROM reviews r JOIN users u ON u.id = r.consumer_id
     WHERE r.product_id = ? ORDER BY r.created_at DESC`,
    productId,
  );
}

export function canReview(consumerId: number, productId: number): boolean {
  const db = getDb();
  const delivered = get(
    db,
    `SELECT 1 FROM orders o JOIN order_items i ON i.order_id = o.id
     WHERE o.consumer_id = ? AND i.product_id = ? AND o.status = 'delivered' LIMIT 1`,
    consumerId,
    productId,
  );
  const reviewed = get(db, "SELECT 1 FROM reviews WHERE consumer_id = ? AND product_id = ?", consumerId, productId);
  return Boolean(delivered && !reviewed);
}

export function listFarms(): Farm[] {
  return all<Farm>(
    getDb(),
    `SELECT f.*, u.name AS farmer_name,
            (SELECT COUNT(*) FROM products p WHERE p.farmer_id = f.user_id AND p.active = 1) AS product_count
     FROM farms f JOIN users u ON u.id = f.user_id ORDER BY f.verified DESC, f.farm_name`,
  );
}

export function getFarm(userId: number): (Farm & { phone: string | null }) | undefined {
  return get(
    getDb(),
    `SELECT f.*, u.name AS farmer_name, u.phone FROM farms f JOIN users u ON u.id = f.user_id WHERE f.user_id = ?`,
    userId,
  );
}

export function farmerProducts(farmerId: number): Product[] {
  return all<Product>(
    getDb(),
    "SELECT * FROM products WHERE farmer_id = ? ORDER BY active DESC, created_at DESC, id DESC",
    farmerId,
  );
}

function withDetails(orders: (Order & { farm_name: string; consumer_name: string })[]): OrderWithDetails[] {
  if (orders.length === 0) return [];
  const ids = orders.map((o) => o.id);
  const items = all<OrderItem>(
    getDb(),
    `SELECT * FROM order_items WHERE order_id IN (${ids.map(() => "?").join(",")})`,
    ...ids,
  );
  return orders.map((o) => ({ ...o, items: items.filter((i) => i.order_id === o.id) }));
}

const ORDER_SELECT = `
  SELECT o.*, f.farm_name, u.name AS consumer_name
  FROM orders o JOIN farms f ON f.user_id = o.farmer_id JOIN users u ON u.id = o.consumer_id`;

export function consumerOrders(consumerId: number): OrderWithDetails[] {
  return withDetails(
    all(getDb(), `${ORDER_SELECT} WHERE o.consumer_id = ? ORDER BY o.created_at DESC, o.id DESC`, consumerId),
  );
}

export function farmerOrders(farmerId: number): OrderWithDetails[] {
  return withDetails(
    all(
      getDb(),
      `${ORDER_SELECT} WHERE o.farmer_id = ?
       ORDER BY CASE o.status WHEN 'pending' THEN 0 WHEN 'accepted' THEN 1 WHEN 'packed' THEN 2
                WHEN 'out_for_delivery' THEN 3 ELSE 4 END, o.created_at DESC`,
      farmerId,
    ),
  );
}

export function farmerStats(farmerId: number) {
  const db = getDb();
  const s = get<{ revenue: number; delivered: number; open: number; total: number }>(
    db,
    `SELECT COALESCE(SUM(CASE WHEN status = 'delivered' THEN subtotal_paise END), 0) AS revenue,
            COUNT(CASE WHEN status = 'delivered' THEN 1 END) AS delivered,
            COUNT(CASE WHEN status IN ('pending','accepted','packed','out_for_delivery') THEN 1 END) AS open,
            COUNT(*) AS total
     FROM orders WHERE farmer_id = ?`,
    farmerId,
  )!;
  const lowStock = get<{ n: number }>(
    db,
    "SELECT COUNT(*) AS n FROM products WHERE farmer_id = ? AND active = 1 AND stock < 10",
    farmerId,
  )!.n;
  const top = all<{ product_name: string; emoji: string; qty: number; revenue: number }>(
    db,
    `SELECT i.product_name, i.emoji, SUM(i.quantity) AS qty, SUM(i.quantity * i.price_paise) AS revenue
     FROM order_items i JOIN orders o ON o.id = i.order_id
     WHERE o.farmer_id = ? AND o.status != 'cancelled'
     GROUP BY i.product_id ORDER BY revenue DESC LIMIT 5`,
    farmerId,
  );
  return { ...s, lowStock, top };
}

export function adminStats() {
  const db = getDb();
  return get<{
    consumers: number;
    farmers: number;
    products: number;
    orders: number;
    gmv: number;
    pending_farms: number;
  }>(
    db,
    `SELECT (SELECT COUNT(*) FROM users WHERE role = 'consumer') AS consumers,
            (SELECT COUNT(*) FROM users WHERE role = 'farmer') AS farmers,
            (SELECT COUNT(*) FROM products WHERE active = 1) AS products,
            (SELECT COUNT(*) FROM orders) AS orders,
            (SELECT COALESCE(SUM(total_paise), 0) FROM orders WHERE status != 'cancelled') AS gmv,
            (SELECT COUNT(*) FROM farms WHERE verified = 0) AS pending_farms`,
  )!;
}

export function recentOrders(limit = 10): (Order & { farm_name: string; consumer_name: string })[] {
  return all(getDb(), `${ORDER_SELECT} ORDER BY o.created_at DESC, o.id DESC LIMIT ?`, limit);
}

export function listUsers() {
  return all<{ id: number; name: string; email: string; role: string; created_at: string }>(
    getDb(),
    "SELECT id, name, email, role, created_at FROM users ORDER BY created_at DESC, id DESC",
  );
}
