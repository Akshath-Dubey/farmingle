import { StatCard, StatusBadge } from "@/components/ui";
import { formatDate, rupees } from "@/lib/format";
import { adminStats, listFarms, listUsers, recentOrders } from "@/lib/queries";
import { VerifyButton } from "./VerifyButton";

export const metadata = { title: "Admin" };

export default function AdminPage() {
  const s = adminStats();
  const farms = listFarms();
  const orders = recentOrders(10);
  const users = listUsers().slice(0, 15);

  return (
    <div className="container-page py-10">
      <h1 className="heading">Admin console</h1>
      <p className="mt-1 text-stone-500">Marketplace health, farm verification and recent activity.</p>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="GMV" value={rupees(s.gmv)} hint="Excludes cancelled" />
        <StatCard label="Orders" value={s.orders} />
        <StatCard label="Farmers" value={s.farmers} hint={`${s.pending_farms} awaiting verification`} />
        <StatCard label="Consumers" value={s.consumers} />
        <StatCard label="Live products" value={s.products} />
      </div>

      <section className="card mt-8 overflow-hidden">
        <h2 className="border-b border-soil-200 px-5 py-3 font-semibold text-leaf-900">Farm verification</h2>
        <ul className="divide-y divide-soil-200">
          {farms.map((f) => (
            <li key={f.user_id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <p className="font-medium text-leaf-900">
                  {f.farm_name} {f.verified === 1 && <span className="text-xs text-leaf-600">✔︎ Verified</span>}
                </p>
                <p className="text-xs text-stone-500">
                  {f.farmer_name} · {f.location} · {f.product_count} products
                </p>
              </div>
              <VerifyButton farmerId={f.user_id} verified={f.verified === 1} />
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="card overflow-x-auto">
          <h2 className="border-b border-soil-200 px-5 py-3 font-semibold text-leaf-900">Recent orders</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-stone-500">
              <tr>
                <th className="px-5 py-2 font-medium">#</th>
                <th className="px-2 py-2 font-medium">Buyer → Farm</th>
                <th className="px-2 py-2 font-medium">Total</th>
                <th className="px-5 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-soil-200">
              {orders.map((o) => (
                <tr key={o.id}>
                  <td className="px-5 py-2 text-stone-500">{o.id}</td>
                  <td className="px-2 py-2">
                    {o.consumer_name} → {o.farm_name}
                    <span className="block text-xs text-stone-400">{formatDate(o.created_at)}</span>
                  </td>
                  <td className="px-2 py-2 tabular-nums">{rupees(o.total_paise)}</td>
                  <td className="px-5 py-2">
                    <StatusBadge status={o.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section className="card overflow-x-auto">
          <h2 className="border-b border-soil-200 px-5 py-3 font-semibold text-leaf-900">Newest users</h2>
          <table className="w-full text-left text-sm">
            <tbody className="divide-y divide-soil-200">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-2">
                    {u.name}
                    <span className="block text-xs text-stone-400">{u.email}</span>
                  </td>
                  <td className="px-2 py-2 capitalize text-stone-600">{u.role}</td>
                  <td className="px-5 py-2 text-xs text-stone-400">{formatDate(u.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
