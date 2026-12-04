import bcrypt from "bcryptjs";
import { handle } from "@/lib/api";
import { get, getDb, run, transaction } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { startSession } from "@/lib/session";
import { signupSchema } from "@/lib/validation";

export async function POST(req: Request) {
  return handle(async () => {
    const input = signupSchema.parse(await req.json());
    const db = getDb();
    if (get(db, "SELECT 1 FROM users WHERE email = ?", input.email))
      throw new HttpError(409, "An account with this email already exists");

    const hash = await bcrypt.hash(input.password, 10);
    const id = transaction(db, () => {
      const res = run(
        db,
        "INSERT INTO users (name, email, password_hash, role, phone) VALUES (?, ?, ?, ?, ?)",
        input.name,
        input.email,
        hash,
        input.role,
        input.phone || null,
      );
      const userId = Number(res.lastInsertRowid);
      if (input.role === "farmer") {
        run(db, "INSERT INTO farms (user_id, farm_name, location) VALUES (?, ?, ?)", userId, input.farmName!, input.location!);
      }
      return userId;
    });

    const user = { id, name: input.name, email: input.email, role: input.role };
    await startSession(user);
    return { user };
  });
}
