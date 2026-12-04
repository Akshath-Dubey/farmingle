import Link from "next/link";
import { OrderActions } from "@/components/OrderActions";
import { OrderCard } from "@/components/OrderCard";
import { EmptyState } from "@/components/ui";
import { consumerOrders } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const metadata = { title: "My orders" };

export default async function OrdersPage({ searchParams }: { searchParams: Promise<{ placed?: string }> }) {
  const user = (await getSession())!;
  const { placed } = await searchParams;
  const orders = await consumerOrders(user.id);
  const placedCount = Number(placed);

  return (
    <div className="container-page py-10">
      <h1 className="heading">My orders</h1>
      {placedCount > 0 && (
        <div className="mt-6 rounded-2xl border border-leaf-200 bg-leaf-50 p-4 text-leaf-900">
          <p className="font-semibold">🎉 Order placed!</p>
          <p className="text-sm text-leaf-700">
            {placedCount > 1
              ? `Your basket was split into ${placedCount} orders, one per farm. Each farmer will confirm separately.`
              : "The farmer will confirm your order shortly."}
          </p>
        </div>
      )}
      <div className="mt-6 space-y-4">
        {orders.length === 0 ? (
          <EmptyState emoji="📦" title="No orders yet">
            <Link href="/market" className="btn-primary mt-2">
              Start shopping
            </Link>
          </EmptyState>
        ) : (
          orders.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              perspective="consumer"
              actions={
                o.status === "delivered" ? (
                  <span className="text-leaf-700">
                    Delivered. Rate items from{" "}
                    {o.items.map((i, idx) => (
                      <span key={i.id}>
                        {idx > 0 && ", "}
                        <Link href={`/product/${i.product_id}`} className="font-semibold underline">
                          {i.product_name}
                        </Link>
                      </span>
                    ))}
                  </span>
                ) : (
                  <OrderActions orderId={o.id} status={o.status} role="consumer" />
                )
              }
            />
          ))
        )}
      </div>
    </div>
  );
}
