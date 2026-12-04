import { handle, parseId } from "@/lib/api";
import { get, getDb, run } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { requireUser } from "@/lib/session";
import type { Product } from "@/lib/types";
import { productUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

async function ownedProduct(ctx: Ctx) {
  const farmer = await requireUser("farmer");
  const id = parseId((await ctx.params).id);
  const product = await get<Product>(await getDb(), "SELECT * FROM products WHERE id = $1", id);
  if (!product) throw new HttpError(404, "Product not found");
  if (product.farmer_id !== farmer.id) throw new HttpError(403, "This is not your product");
  return product;
}

export async function PATCH(req: Request, ctx: Ctx) {
  return handle(async () => {
    const product = await ownedProduct(ctx);
    const u = productUpdateSchema.parse(await req.json());
    // Column names are fixed here, never taken from the request.
    const columns: Record<string, string | number | undefined> = {
      name: u.name,
      category: u.category,
      description: u.description,
      price_paise: u.price === undefined ? undefined : Math.round(u.price * 100),
      unit: u.unit,
      stock: u.stock,
      organic: u.organic === undefined ? undefined : u.organic ? 1 : 0,
      emoji: u.emoji,
      active: u.active === undefined ? undefined : u.active ? 1 : 0,
    };
    const entries = Object.entries(columns).filter(([, v]) => v !== undefined) as [string, string | number][];
    if (entries.length === 0) return { ok: true };
    const sets = entries.map(([k], i) => `${k} = $${i + 1}`).join(", ");
    await run(
      await getDb(),
      `UPDATE products SET ${sets} WHERE id = $${entries.length + 1}`,
      ...entries.map(([, v]) => v),
      product.id,
    );
    return { ok: true };
  });
}

/** Soft delete: keeps order history intact. */
export async function DELETE(_req: Request, ctx: Ctx) {
  return handle(async () => {
    const product = await ownedProduct(ctx);
    await run(await getDb(), "UPDATE products SET active = 0 WHERE id = $1", product.id);
    return { ok: true };
  });
}
