import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/jwt";
import type { Role } from "@/lib/types";

/** Route-level RBAC. API routes re-check permissions server-side; this guards pages. */
const RULES: { prefix: string; roles: Role[] }[] = [
  { prefix: "/farmer", roles: ["farmer"] },
  { prefix: "/admin", roles: ["admin"] },
  { prefix: "/orders", roles: ["consumer"] },
  { prefix: "/checkout", roles: ["consumer"] },
];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const user = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  if ((pathname === "/login" || pathname === "/signup") && user) {
    return NextResponse.redirect(new URL(homeFor(user.role), req.url));
  }

  const rule = RULES.find((r) => pathname === r.prefix || pathname.startsWith(r.prefix + "/"));
  if (!rule) return NextResponse.next();

  if (!user) {
    const url = new URL("/login", req.url);
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (!rule.roles.includes(user.role)) return NextResponse.redirect(new URL(homeFor(user.role), req.url));
  return NextResponse.next();
}

function homeFor(role: Role) {
  return role === "farmer" ? "/farmer" : role === "admin" ? "/admin" : "/market";
}

export const config = {
  matcher: ["/farmer/:path*", "/admin/:path*", "/orders/:path*", "/checkout/:path*", "/login", "/signup"],
};
