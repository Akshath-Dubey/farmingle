import bcrypt from "bcryptjs";
import { handle } from "@/lib/api";
import { get, getDb, isUniqueViolation, run, transaction } from "@/lib/db";
import { HttpError } from "@/lib/errors";
import { startSession } from "@/lib/session";
import { signupSchema } from "@/lib/validation";

const EMAIL_TAKEN = "An account with this email already exists";

export async function POST(req: Request) {
  return handle(async () => {
    const input = signupSchema.parse(await req.json());
    const db = await getDb();
    if (await get(db, "SELECT 1 FROM users WHERE email = $1", input.email)) throw new HttpError(409, EMAIL_TAKEN);

    const hash = await bcrypt.hash(input.password, 10);
    let id: number;
    try {
      id = await transaction(db, async (tx) => {
        const { id: userId } = (await get<{ id: number }>(
          tx,
          "INSERT INTO users (name, email, password_hash, role, phone) VALUES ($1, $2, $3, $4, $5) RETURNING id",
          input.name,
          input.email,
          hash,
          input.role,
          input.phone || null,
        ))!;
        if (input.role === "farmer") {
          await run(
            tx,
            "INSERT INTO farms (user_id, farm_name, location) VALUES ($1, $2, $3)",
            userId,
            input.farmName!,
            input.location!,
          );
        }
        return userId;
      });
    } catch (err) {
      // Two signups with the same email at once: the UNIQUE constraint decides.
      if (isUniqueViolation(err)) throw new HttpError(409, EMAIL_TAKEN);
      throw err;
    }

    const user = { id, name: input.name, email: input.email, role: input.role };
    await startSession(user);
    return { user };
  });
}
