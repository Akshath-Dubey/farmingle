import type { OrderStatus, Role } from "./types";

/** Pure business rules for orders — no I/O, fully unit-tested. */

export const FREE_DELIVERY_THRESHOLD_PAISE = 49900; // ₹499
export const DELIVERY_FEE_PAISE = 3000; // ₹30

export function deliveryFee(subtotalPaise: number): number {
  return subtotalPaise >= FREE_DELIVERY_THRESHOLD_PAISE ? 0 : DELIVERY_FEE_PAISE;
}

const FARMER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["accepted", "cancelled"],
  accepted: ["packed", "cancelled"],
  packed: ["out_for_delivery"],
  out_for_delivery: ["delivered"],
  delivered: [],
  cancelled: [],
};

const CONSUMER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ["cancelled"],
  accepted: [],
  packed: [],
  out_for_delivery: [],
  delivered: [],
  cancelled: [],
};

export function allowedTransitions(from: OrderStatus, role: Role): OrderStatus[] {
  if (role === "farmer") return FARMER_TRANSITIONS[from];
  if (role === "consumer") return CONSUMER_TRANSITIONS[from];
  return [];
}

export function canTransition(from: OrderStatus, to: OrderStatus, role: Role): boolean {
  return allowedTransitions(from, role).includes(to);
}

export interface CartLine {
  productId: number;
  quantity: number;
}

/** Merge duplicate product lines and drop non-positive quantities. */
export function normalizeCart(lines: CartLine[]): CartLine[] {
  const merged = new Map<number, number>();
  for (const { productId, quantity } of lines) {
    if (quantity <= 0) continue;
    merged.set(productId, (merged.get(productId) ?? 0) + quantity);
  }
  return [...merged].map(([productId, quantity]) => ({ productId, quantity }));
}

/** Group priced lines by farmer — one order per farmer, so each farm fulfils independently. */
export function groupByFarmer<T extends { farmerId: number }>(lines: T[]): Map<number, T[]> {
  const groups = new Map<number, T[]>();
  for (const line of lines) {
    const list = groups.get(line.farmerId) ?? [];
    list.push(line);
    groups.set(line.farmerId, list);
  }
  return groups;
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  accepted: "Accepted",
  packed: "Packed",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
