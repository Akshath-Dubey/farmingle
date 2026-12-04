"use client";

import Link from "next/link";
import { QuantityStepper } from "@/components/AddToCart";
import { useCart, type CartItem } from "@/components/CartProvider";
import { EmptyState } from "@/components/ui";
import { rupees } from "@/lib/format";
import { deliveryFee, FREE_DELIVERY_THRESHOLD_PAISE, groupByFarmer } from "@/lib/order-logic";

export default function CartPage() {
  const { items, ready, setQuantity, remove } = useCart();

  if (!ready) return <div className="container-page py-10 text-stone-400">Loading your cart…</div>;

  if (items.length === 0) {
    return (
      <div className="container-page py-10">
        <EmptyState emoji="🧺" title="Your basket is empty">
          <Link href="/market" className="btn-primary mt-2">
            Browse the market
          </Link>
        </EmptyState>
      </div>
    );
  }

  const groups = [...groupByFarmer(items)];
  const totals = groups.map(([, list]) => {
    const subtotal = list.reduce((s, i) => s + i.pricePaise * i.quantity, 0);
    return { subtotal, fee: deliveryFee(subtotal) };
  });
  const grand = totals.reduce((s, t) => s + t.subtotal + t.fee, 0);

  return (
    <div className="container-page py-10">
      <h1 className="heading">Your basket</h1>
      <p className="mt-1 text-sm text-stone-500">
        Items from different farms ship as separate orders. Free delivery on orders over{" "}
        {rupees(FREE_DELIVERY_THRESHOLD_PAISE)} per farm.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {groups.map(([farmerId, list], gi) => (
            <section key={farmerId} className="card overflow-hidden">
              <header className="flex items-center justify-between border-b border-soil-200 bg-soil-100/50 px-5 py-3">
                <Link href={`/farms/${farmerId}`} className="font-semibold text-leaf-900 hover:underline">
                  🧑‍🌾 {list[0].farmName}
                </Link>
                <span className="text-xs text-stone-500">
                  {totals[gi].fee === 0
                    ? "Free delivery"
                    : `Add ${rupees(FREE_DELIVERY_THRESHOLD_PAISE - totals[gi].subtotal)} for free delivery`}
                </span>
              </header>
              <ul className="divide-y divide-soil-200">
                {list.map((i: CartItem) => (
                  <li key={i.productId} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <span className="text-4xl">{i.emoji}</span>
                    <div className="min-w-32 flex-1">
                      <Link href={`/product/${i.productId}`} className="font-medium text-leaf-900 hover:underline">
                        {i.name}
                      </Link>
                      <p className="text-xs text-stone-500">
                        {rupees(i.pricePaise)} / {i.unit}
                      </p>
                    </div>
                    <QuantityStepper value={i.quantity} max={i.stock} onChange={(n) => setQuantity(i.productId, n)} />
                    <p className="w-20 text-right font-semibold tabular-nums">{rupees(i.pricePaise * i.quantity)}</p>
                    <button onClick={() => remove(i.productId)} className="text-xs text-stone-400 hover:text-red-600">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <h2 className="font-semibold text-leaf-900">Order summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            {groups.map(([farmerId, list], gi) => (
              <div key={farmerId} className="flex justify-between text-stone-600">
                <dt className="truncate pr-2">{list[0].farmName}</dt>
                <dd className="tabular-nums">
                  {rupees(totals[gi].subtotal)}
                  {totals[gi].fee > 0 && <span className="text-stone-400"> + {rupees(totals[gi].fee)}</span>}
                </dd>
              </div>
            ))}
            <div className="flex justify-between border-t border-soil-200 pt-3 text-base font-semibold text-leaf-900">
              <dt>Total</dt>
              <dd className="tabular-nums">{rupees(grand)}</dd>
            </div>
          </dl>
          <Link href="/checkout" className="btn-primary mt-5 w-full">
            Checkout →
          </Link>
          <p className="mt-3 text-center text-xs text-stone-400">Prices are re-checked with the farm at checkout.</p>
        </aside>
      </div>
    </div>
  );
}
