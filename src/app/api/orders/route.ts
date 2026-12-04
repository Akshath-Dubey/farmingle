import { handle } from "@/lib/api";
import { getDb } from "@/lib/db";
import { placeOrder } from "@/lib/orders";
import { consumerOrders } from "@/lib/queries";
import { requireUser } from "@/lib/session";
import { checkoutSchema } from "@/lib/validation";

export async function GET() {
  return handle(async () => {
    const user = await requireUser("consumer");
    return { orders: await consumerOrders(user.id) };
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser("consumer");
    const input = checkoutSchema.parse(await req.json());
    return placeOrder(await getDb(), user.id, input.items, {
      address: input.address,
      phone: input.phone,
      notes: input.notes,
    });
  });
}
