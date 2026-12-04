import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { MAX_INT } from "./db";
import { HttpError } from "./errors";

/** Wrap a route handler body so thrown HttpError / ZodError become clean JSON responses. */
export async function handle(fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    const data = await fn();
    return NextResponse.json(data ?? { ok: true });
  } catch (err) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
    if (err instanceof ZodError) {
      const first = err.issues[0];
      return NextResponse.json(
        { error: first?.message ?? "Invalid input", fields: err.flatten().fieldErrors },
        { status: 400 },
      );
    }
    if (err instanceof SyntaxError) return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
  }
}

/** A route param as a database id, or null if it can't be one (Postgres INTEGER range). */
export function toId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 && id <= MAX_INT ? id : null;
}

export function parseId(raw: string): number {
  const id = toId(raw);
  if (id === null) throw new HttpError(400, "Invalid id");
  return id;
}
