import { handle } from "@/lib/api";
import { getDb, run, transaction } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { farmProfileSchema } from "@/lib/validation";

export async function PATCH(req: Request) {
  return handle(async () => {
    const farmer = await requireUser("farmer");
    const p = farmProfileSchema.parse(await req.json());
    await transaction(await getDb(), async (tx) => {
      await run(
        tx,
        "UPDATE farms SET farm_name = $1, location = $2, bio = $3 WHERE user_id = $4",
        p.farmName,
        p.location,
        p.bio,
        farmer.id,
      );
      await run(tx, "UPDATE users SET phone = $1 WHERE id = $2", p.phone || null, farmer.id);
    });
    return { ok: true };
  });
}
