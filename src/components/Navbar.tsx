import Link from "next/link";
import { getSession } from "@/lib/session";
import { CartLink } from "./CartLink";
import { LogoutButton } from "./LogoutButton";

export async function Navbar() {
  const user = await getSession();

  const links =
    user?.role === "farmer"
      ? [
          { href: "/farmer", label: "Dashboard" },
          { href: "/farmer/products", label: "My produce" },
          { href: "/farmer/orders", label: "Orders" },
          { href: "/farmer/profile", label: "Farm profile" },
        ]
      : user?.role === "admin"
        ? [
            { href: "/admin", label: "Admin" },
            { href: "/market", label: "Market" },
          ]
        : [
            { href: "/market", label: "Market" },
            { href: "/farms", label: "Farms" },
            ...(user ? [{ href: "/orders", label: "My orders" }] : []),
          ];

  return (
    <header className="sticky top-0 z-30 border-b border-soil-200 bg-soil-50/90 backdrop-blur">
      <nav className="container-page flex h-16 items-center gap-4">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-semibold text-leaf-700">
          <span aria-hidden>🌱</span> Farmingle
        </Link>
        <div className="ml-4 hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-full px-3 py-1.5 text-sm font-medium text-stone-600 hover:bg-leaf-50 hover:text-leaf-700"
            >
              {l.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {(!user || user.role === "consumer") && <CartLink />}
          {user ? (
            <>
              <span className="hidden text-sm text-stone-500 sm:inline">Hi, {user.name.split(" ")[0]}</span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/login" className="btn-secondary btn-sm">
                Log in
              </Link>
              <Link href="/signup" className="btn-primary btn-sm hidden sm:inline-flex">
                Sign up
              </Link>
            </>
          )}
        </div>
      </nav>
      <div className="container-page flex gap-1 overflow-x-auto pb-2 md:hidden">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="shrink-0 rounded-full bg-white px-3 py-1 text-xs font-medium text-stone-600 ring-1 ring-soil-200"
          >
            {l.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
