import { handle } from "@/lib/api";
import { getDb, run, transaction } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { farmProfileSchema } from "@/lib/validation";

export async function PATCH(req: Request) {
  return handle(async () => {
    const farmer = await requireUser("farmer");
    const p = farmProfileSchema.parse(await req.json());
    const db = getDb();
    transaction(db, () => {
      run(db, "UPDATE farms SET farm_name = ?, location = ?, bio = ? WHERE user_id = ?", p.farmName, p.location, p.bio, farmer.id);
      run(db, "UPDATE users SET phone = ? WHERE id = ?", p.phone || null, farmer.id);
    });
    return { ok: true };
  });
}
