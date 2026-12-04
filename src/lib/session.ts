import { cookies } from "next/headers";
import { HttpError } from "./errors";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySession } from "./jwt";
import type { Role, SessionUser } from "./types";

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

export async function requireUser(...roles: Role[]): Promise<SessionUser> {
  const user = await getSession();
  if (!user) throw new HttpError(401, "Please log in to continue");
  if (roles.length && !roles.includes(user.role)) throw new HttpError(403, "You do not have permission to do that");
  return user;
}

export async function startSession(user: SessionUser) {
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
