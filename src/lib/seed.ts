import type { Db } from "./db";
import bcrypt from "bcryptjs";

/** Demo data so the app is usable on first run. All demo accounts use password: password123 */
export const DEMO_PASSWORD = "password123";

// [name, category, description, priceRupees, unit, stock, organic, emoji]
type SeedProduct = [string, string, string, number, string, number, boolean, string];

interface SeedFarm {
  name: string;
  email: string;
  phone: string;
  farm: string;
  location: string;
  bio: string;
  verified: boolean;
  products: SeedProduct[];
}

const FARMS: SeedFarm[] = [
  {
    name: "Ramesh Patil",
    email: "ramesh@farmingle.dev",
    phone: "9800000001",
    farm: "Patil Organic Farms",
    location: "Nashik, Maharashtra",
    bio: "Third-generation farmers growing chemical-free vegetables and grapes on 12 acres near the Godavari.",
    verified: true,
    products: [
      ["Tomatoes", "Vegetables", "Vine-ripened desi tomatoes, harvested this morning.", 40, "kg", 120, true, "🍅"],
      ["Onions", "Vegetables", "Nashik red onions, sun-cured for longer shelf life.", 35, "kg", 200, false, "🧅"],
      ["Black Grapes", "Fruits", "Sweet seedless grapes from our own vineyard.", 120, "kg", 60, true, "🍇"],
      ["Green Chillies", "Vegetables", "Fiery and fresh, perfect for tadka.", 20, "250 g", 80, true, "🌶️"],
      ["Spinach", "Leafy Greens", "Tender palak leaves, washed and bundled.", 25, "bunch", 50, true, "🥬"],
      ["Brinjal", "Vegetables", "Glossy purple brinjals, ideal for bharta.", 45, "kg", 70, false, "🍆"],
    ],
  },
  {
    name: "Lakshmi Reddy",
    email: "lakshmi@farmingle.dev",
    phone: "9800000002",
    farm: "Godavari Dairy & Fields",
    location: "Guntur, Andhra Pradesh",
    bio: "A women-led cooperative of 20 families producing A2 milk, free-range eggs and Guntur spices.",
    verified: true,
    products: [
      ["A2 Cow Milk", "Dairy & Eggs", "Fresh A2 milk from grass-fed Gir cows, delivered within 12 hours.", 70, "litre", 100, true, "🥛"],
      ["Free-range Eggs", "Dairy & Eggs", "Country eggs from free-roaming hens.", 96, "dozen", 60, true, "🥚"],
      ["Paneer", "Dairy & Eggs", "Soft, hand-pressed paneer made daily.", 110, "250 g", 40, false, "🧀"],
      ["Guntur Red Chilli Powder", "Spices & Herbs", "Stone-ground from sun-dried Guntur chillies.", 90, "250 g", 90, false, "🌶️"],
      ["Turmeric Powder", "Spices & Herbs", "High-curcumin turmeric, ground in small batches.", 80, "250 g", 75, true, "🫚"],
      ["Wild Forest Honey", "Honey & Others", "Raw unprocessed honey from the Nallamala forest.", 350, "500 g", 30, true, "🍯"],
    ],
  },
  {
    name: "Gurpreet Singh",
    email: "gurpreet@farmingle.dev",
    phone: "9800000003",
    farm: "Singh Family Orchards",
    location: "Ludhiana, Punjab",
    bio: "Wheat, pulses and seasonal fruit from the heart of Punjab. New to Farmingle!",
    verified: false,
    products: [
      ["Whole Wheat Atta", "Grains & Pulses", "Chakki-ground atta from our own Sharbati wheat.", 55, "kg", 150, false, "🌾"],
      ["Basmati Rice", "Grains & Pulses", "Aged long-grain basmati with a rich aroma.", 140, "kg", 90, false, "🍚"],
      ["Moong Dal", "Grains & Pulses", "Unpolished split green gram.", 130, "kg", 80, true, "🫘"],
      ["Kinnow Oranges", "Fruits", "Juicy Punjab kinnows, in season now.", 60, "kg", 100, false, "🍊"],
      ["Carrots", "Vegetables", "Sweet red winter carrots, great for gajar halwa.", 40, "kg", 110, true, "🥕"],
      ["Mustard Greens", "Leafy Greens", "Fresh sarson for saag.", 30, "bunch", 45, true, "🥗"],
    ],
  },
];

type Row = { id: number; farmer_id: number; name: string; unit: string; emoji: string; price_paise: number };

/** Inserts demo data. Call inside a transaction (initDb does). */
export async function seed(db: Db) {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const one = async <T>(sql: string, params: (string | number | null)[]) =>
    (await db.query(sql, params)).rows[0] as T;

  const insertUser = async (name: string, email: string, role: string, phone: string | null) =>
    (
      await one<{ id: number }>(
        "INSERT INTO users (name, email, password_hash, role, phone) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [name, email, hash, role, phone],
      )
    ).id;

  await insertUser("Admin", "admin@farmingle.dev", "admin", null);
  const consumerId = await insertUser("Ananya Sharma", "consumer@farmingle.dev", "consumer", "9900000001");

  const products: Row[] = [];
  for (const f of FARMS) {
    const farmerId = await insertUser(f.name, f.email, "farmer", f.phone);
    await db.query("INSERT INTO farms (user_id, farm_name, location, bio, verified) VALUES ($1, $2, $3, $4, $5)", [
      farmerId,
      f.farm,
      f.location,
      f.bio,
      f.verified ? 1 : 0,
    ]);
    for (const [name, category, description, price, unit, stock, organic, emoji] of f.products) {
      products.push(
        await one<Row>(
          `INSERT INTO products (farmer_id, name, category, description, price_paise, unit, stock, organic, emoji)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING id, farmer_id, name, unit, emoji, price_paise`,
          [farmerId, name, category, description, price * 100, unit, stock, organic ? 1 : 0, emoji],
        ),
      );
    }
  }

  const tomato = products[0];
  const grapes = products[2];
  const milk = products[6];

  // A delivered past order (so the demo consumer can leave reviews) and an in-flight one.
  const addOrder = async (farmerId: number, status: string, items: [Row, number][], daysAgo: number) => {
    const subtotal = items.reduce((s, [p, q]) => s + p.price_paise * q, 0);
    const fee = subtotal >= 49900 ? 0 : 3000;
    const { id: orderId } = await one<{ id: number }>(
      `INSERT INTO orders (checkout_id, consumer_id, farmer_id, status, subtotal_paise, delivery_fee_paise, total_paise,
                           address, phone, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9,
               now() - make_interval(days => $10::int), now() - make_interval(days => $10::int))
       RETURNING id`,
      [
        `seed-${daysAgo}-${farmerId}`,
        consumerId,
        farmerId,
        status,
        subtotal,
        fee,
        subtotal + fee,
        "Flat 12B, Green Residency, Koregaon Park, Pune 411001",
        "9900000001",
        daysAgo,
      ],
    );
    for (const [p, q] of items) {
      await db.query(
        `INSERT INTO order_items (order_id, product_id, product_name, unit, emoji, price_paise, quantity)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [orderId, p.id, p.name, p.unit, p.emoji, p.price_paise, q],
      );
    }
  };

  await addOrder(tomato.farmer_id, "delivered", [[tomato, 2], [grapes, 1]], 6);
  await addOrder(milk.farmer_id, "accepted", [[milk, 4]], 1);

  await db.query("INSERT INTO reviews (product_id, consumer_id, rating, comment) VALUES ($1, $2, $3, $4)", [
    tomato.id,
    consumerId,
    5,
    "Best tomatoes I've had in Pune. You can taste the difference.",
  ]);
}
