import { handle, parseId } from "@/lib/api";
import { getDb } from "@/lib/db";
import { updateOrderStatus } from "@/lib/orders";
import { requireUser } from "@/lib/session";
import { statusSchema } from "@/lib/validation";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser("farmer", "consumer");
    const id = parseId((await ctx.params).id);
    const { status } = statusSchema.parse(await req.json());
    return { order: await updateOrderStatus(await getDb(), id, user, status) };
  });
}
