export type Role = "consumer" | "farmer" | "admin";

export const CATEGORIES = [
  "Vegetables",
  "Fruits",
  "Leafy Greens",
  "Grains & Pulses",
  "Dairy & Eggs",
  "Spices & Herbs",
  "Honey & Others",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const UNITS = ["kg", "500 g", "250 g", "dozen", "litre", "bunch", "piece", "pack"] as const;

export const ORDER_STATUSES = [
  "pending",
  "accepted",
  "packed",
  "out_for_delivery",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface Product {
  id: number;
  farmer_id: number;
  name: string;
  category: string;
  description: string;
  price_paise: number;
  unit: string;
  stock: number;
  organic: number;
  emoji: string;
  active: number;
  created_at: string;
}

export interface ProductWithFarm extends Product {
  farm_name: string;
  location: string;
  verified: number;
  avg_rating: number | null;
  review_count: number;
}

export interface Farm {
  user_id: number;
  farm_name: string;
  location: string;
  bio: string;
  verified: number;
  farmer_name: string;
  product_count?: number;
}

export interface Order {
  id: number;
  checkout_id: string;
  consumer_id: number;
  farmer_id: number;
  status: OrderStatus;
  subtotal_paise: number;
  delivery_fee_paise: number;
  total_paise: number;
  address: string;
  phone: string;
  notes: string;
  payment_method: string;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  product_id: number;
  product_name: string;
  unit: string;
  emoji: string;
  price_paise: number;
  quantity: number;
}

export interface OrderWithDetails extends Order {
  items: OrderItem[];
  farm_name: string;
  consumer_name: string;
}

export interface Review {
  id: number;
  product_id: number;
  consumer_id: number;
  rating: number;
  comment: string;
  created_at: string;
  consumer_name: string;
}
