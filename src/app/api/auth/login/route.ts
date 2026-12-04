import bcrypt from "bcryptjs";
import { handle } from "@/lib/api";
import { get, getDb } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { startSession } from "@/lib/session";
import type { Role } from "@/lib/types";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  return handle(async () => {
    const { email, password } = loginSchema.parse(await req.json());
    const row = await get<{ id: number; name: string; email: string; role: Role; password_hash: string }>(
      await getDb(),
      "SELECT id, name, email, role, password_hash FROM users WHERE email = $1",
      email,
    );
    if (!row || !(await bcrypt.compare(password, row.password_hash)))
      throw new HttpError(401, "Incorrect email or password");

    const user = { id: row.id, name: row.name, email: row.email, role: row.role };
    await startSession(user);
    return { user };
  });
}
