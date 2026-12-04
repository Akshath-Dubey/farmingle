import Link from "next/link";
import { StatCard } from "@/components/ui";
import { rupees } from "@/lib/format";
import { farmerStats, getFarm } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const metadata = { title: "Farmer dashboard" };

export default async function FarmerDashboard() {
  const user = (await getSession())!;
  const [farm, s] = await Promise.all([getFarm(user.id), farmerStats(user.id)]);

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-stone-500">Namaste, {user.name.split(" ")[0]} 👋</p>
          <h1 className="heading">{farm?.farm_name ?? "Your farm"}</h1>
        </div>
        <Link href="/farmer/products/new" className="btn-primary">
          + List new produce
        </Link>
      </div>

      {farm && farm.verified === 0 && (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Verification pending</p>
          <p>
            You can already sell. Once the Farmingle team verifies your farm, buyers will see a ✔︎ badge. A complete{" "}
            <Link href="/farmer/profile" className="font-semibold underline">
              farm profile
            </Link>{" "}
            helps.
          </p>
        </div>
      )}

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Earnings (delivered)" value={rupees(s.revenue)} hint="Paid in cash on delivery" />
        <StatCard label="Open orders" value={s.open} hint="Waiting for action" />
        <StatCard label="Delivered orders" value={s.delivered} hint={`${s.total} orders in total`} />
        <StatCard label="Low stock items" value={s.lowStock} hint="Fewer than 10 left" />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-semibold text-leaf-900">Best sellers</h2>
          {s.top.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500">No sales yet. Your best sellers will appear here.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {s.top.map((t) => {
                const pct = Math.round((t.revenue / s.top[0].revenue) * 100);
                return (
                  <li key={t.product_name}>
                    <div className="flex justify-between text-sm">
                      <span>
                        {t.emoji} {t.product_name} <span className="text-stone-400">· {t.qty} sold</span>
                      </span>
                      <span className="font-semibold tabular-nums">{rupees(t.revenue)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-soil-100">
                      <div className="h-2 rounded-full bg-leaf-500" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section className="card p-6">
          <h2 className="font-semibold text-leaf-900">Quick actions</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              ["/farmer/orders", "📦", "Manage orders", `${s.open} need attention`],
              ["/farmer/products", "🥕", "Update stock & prices", "Keep your listings fresh"],
              ["/farmer/profile", "🏡", "Edit farm profile", "Tell buyers your story"],
              [`/farms/${user.id}`, "👀", "View public page", "See what buyers see"],
            ].map(([href, emoji, title, sub]) => (
              <Link key={href} href={href} className="rounded-xl border border-soil-200 p-4 transition hover:border-leaf-500">
                <p className="text-2xl">{emoji}</p>
                <p className="mt-1 text-sm font-semibold text-leaf-900">{title}</p>
                <p className="text-xs text-stone-500">{sub}</p>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
