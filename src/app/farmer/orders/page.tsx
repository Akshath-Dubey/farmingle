import Link from "next/link";
import { OrderActions } from "@/components/OrderActions";
import { OrderCard } from "@/components/OrderCard";
import { EmptyState } from "@/components/ui";
import { farmerOrders } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const metadata = { title: "Incoming orders" };

const TABS = [
  { key: "open", label: "Needs action" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
] as const;

export default async function FarmerOrdersPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = (await getSession())!;
  const { tab: tabParam } = await searchParams;
  const tab = TABS.find((t) => t.key === tabParam)?.key ?? "open";
  const all = await farmerOrders(user.id);
  const orders = all.filter((o) =>
    tab === "all" ? true : tab === "open" ? !["delivered", "cancelled"].includes(o.status) : o.status === tab,
  );
  const openCount = all.filter((o) => !["delivered", "cancelled"].includes(o.status)).length;

  return (
    <div className="container-page py-10">
      <h1 className="heading">Incoming orders</h1>
      <p className="mt-1 text-stone-500">Accept, pack and deliver. Buyers see every status update.</p>
      <nav className="mt-6 flex gap-2 overflow-x-auto">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/farmer/orders?tab=${t.key}`}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ring-1 ${tab === t.key ? "bg-leaf-600 text-white ring-leaf-600" : "bg-white text-stone-600 ring-soil-200"}`}
          >
            {t.label}
            {t.key === "open" && openCount > 0 && ` (${openCount})`}
          </Link>
        ))}
      </nav>
      <div className="mt-6 space-y-4">
        {orders.length === 0 ? (
          <EmptyState emoji="📭" title={tab === "open" ? "You're all caught up" : "No orders here"}>
            New orders from buyers will show up here.
          </EmptyState>
        ) : (
          orders.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              perspective="farmer"
              actions={<OrderActions orderId={o.id} status={o.status} role="farmer" />}
            />
          ))
        )}
      </div>
    </div>
  );
}
