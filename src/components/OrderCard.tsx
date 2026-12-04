import { formatDate, rupees } from "@/lib/format";
import { STATUS_LABEL } from "@/lib/order-logic";
import type { OrderStatus, OrderWithDetails } from "@/lib/types";
import { StatusBadge } from "./ui";

const TIMELINE: OrderStatus[] = ["pending", "accepted", "packed", "out_for_delivery", "delivered"];

export function OrderCard({
  order,
  perspective,
  actions,
}: {
  order: OrderWithDetails;
  perspective: "consumer" | "farmer";
  actions?: React.ReactNode;
}) {
  const step = TIMELINE.indexOf(order.status);
  return (
    <article className="card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-soil-200 bg-soil-100/50 px-5 py-3">
        <div>
          <p className="font-semibold text-leaf-900">
            Order #{order.id} · {perspective === "consumer" ? order.farm_name : order.consumer_name}
          </p>
          <p className="text-xs text-stone-500">Placed {formatDate(order.created_at)}</p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      {order.status !== "cancelled" && (
        <ol className="flex gap-1 px-5 pt-4" aria-label="Order progress">
          {TIMELINE.map((s, i) => (
            <li key={s} className="flex-1">
              <div className={`h-1.5 rounded-full ${i <= step ? "bg-leaf-500" : "bg-soil-200"}`} />
              <p className={`mt-1 hidden text-[10px] sm:block ${i <= step ? "text-leaf-700" : "text-stone-400"}`}>{STATUS_LABEL[s]}</p>
            </li>
          ))}
        </ol>
      )}

      <ul className="space-y-1 px-5 py-4 text-sm">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-2">
            <span>
              {i.emoji} {i.product_name} <span className="text-stone-400">× {i.quantity} {i.unit}</span>
            </span>
            <span className="tabular-nums text-stone-600">{rupees(i.price_paise * i.quantity)}</span>
          </li>
        ))}
        <li className="flex justify-between gap-2 text-stone-500">
          <span>Delivery</span>
          <span className="tabular-nums">{order.delivery_fee_paise ? rupees(order.delivery_fee_paise) : "Free"}</span>
        </li>
        <li className="flex justify-between gap-2 border-t border-soil-200 pt-2 font-semibold text-leaf-900">
          <span>Total (cash on delivery)</span>
          <span className="tabular-nums">{rupees(order.total_paise)}</span>
        </li>
      </ul>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-soil-200 px-5 py-3 text-xs text-stone-500">
        <p className="max-w-md">
          📍 {order.address}
          {perspective === "farmer" && <> · 📞 {order.phone}</>}
          {order.notes && <span className="block italic">“{order.notes}”</span>}
        </p>
        {actions}
      </footer>
    </article>
  );
}
