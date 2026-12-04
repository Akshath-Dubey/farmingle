import { z } from "zod";
import { handle, parseId } from "@/lib/api";
import { getDb, run } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { requireUser } from "@/lib/session";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireUser("admin");
    const id = parseId((await ctx.params).id);
    const { verified } = z.object({ verified: z.boolean() }).parse(await req.json());
    const res = run(getDb(), "UPDATE farms SET verified = ? WHERE user_id = ?", verified ? 1 : 0, id);
    if (res.changes === 0) throw new HttpError(404, "Farm not found");
    return { ok: true };
  });
}
