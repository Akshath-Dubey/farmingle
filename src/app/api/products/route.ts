import { handle } from "@/lib/api";
import { get, getDb } from "@/lib/db";
import { listProducts } from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { productSchema } from "@/lib/validation";

/** Public catalogue search: GET /api/products?q=&category=&organic=1&sort= */
export async function GET(req: Request) {
  return handle(async () => {
    const sp = new URL(req.url).searchParams;
    const sort = sp.get("sort");
    return {
      products: await listProducts({
        q: sp.get("q")?.trim().slice(0, 100) || undefined,
        category: sp.get("category") ?? undefined,
        organic: sp.get("organic") === "1",
        sort: sort === "price_asc" || sort === "price_desc" || sort === "rating" ? sort : "newest",
      }),
    };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const farmer = await requireUser("farmer");
    const p = productSchema.parse(await req.json());
    const row = await get<{ id: number }>(
      await getDb(),
      `INSERT INTO products (farmer_id, name, category, description, price_paise, unit, stock, organic, emoji)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      farmer.id,
      p.name,
      p.category,
      p.description,
      Math.round(p.price * 100),
      p.unit,
      p.stock,
      p.organic ? 1 : 0,
      p.emoji,
    );
    return { id: row!.id };
  });
}
