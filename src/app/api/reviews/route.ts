import { handle } from "@/lib/api";
import { getDb } from "@/lib/db";
import { createReview } from "@/lib/orders";
import { requireUser } from "@/lib/session";
import { reviewSchema } from "@/lib/validation";

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser("consumer");
    const r = reviewSchema.parse(await req.json());
    await createReview(await getDb(), user.id, r.productId, r.rating, r.comment);
    return { ok: true };
  });
}
