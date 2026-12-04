"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/components/CartProvider";
import { api } from "@/lib/client";
import { rupees } from "@/lib/format";
import { deliveryFee, groupByFarmer } from "@/lib/order-logic";

export function CheckoutForm({ defaultPhone, defaultAddress }: { defaultPhone: string; defaultAddress: string }) {
  const router = useRouter();
  const { items, ready, clear } = useCart();
  const [address, setAddress] = useState(defaultAddress);
  const [phone, setPhone] = useState(defaultPhone);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!ready) return <p className="mt-6 text-stone-400">Loading…</p>;
  if (items.length === 0 && !busy) {
    return (
      <p className="mt-6 text-stone-600">
        Your basket is empty.{" "}
        <Link href="/market" className="font-semibold text-leaf-700 underline">
          Go shopping
        </Link>
      </p>
    );
  }

  const groups = [...groupByFarmer(items)];
  const total = groups.reduce((s, [, list]) => {
    const sub = list.reduce((a, i) => a + i.pricePaise * i.quantity, 0);
    return s + sub + deliveryFee(sub);
  }, 0);

  return (
    <form
      className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          const res = await api<{ orderIds: number[] }>("/api/orders", "POST", {
            items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
            address,
            phone,
            notes: notes || undefined,
          });
          clear();
          router.push(`/orders?placed=${res.orderIds.length}`);
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <div className="card space-y-4 p-6">
        <h2 className="font-semibold text-leaf-900">Delivery details</h2>
        <div>
          <label className="label" htmlFor="address">
            Delivery address
          </label>
          <textarea
            id="address"
            className="input"
            rows={3}
            required
            minLength={10}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="House / flat, street, area, city, PIN"
          />
        </div>
        <div>
          <label className="label" htmlFor="phone">
            Mobile number
          </label>
          <input
            id="phone"
            type="tel"
            className="input"
            required
            pattern="[6-9][0-9]{9}"
            title="10-digit Indian mobile number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9876543210"
          />
        </div>
        <div>
          <label className="label" htmlFor="notes">
            Note for the farmer (optional)
          </label>
          <input id="notes" className="input" maxLength={300} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Leave with the security guard" />
        </div>
        <div className="rounded-xl bg-leaf-50 p-4 text-sm text-leaf-900">
          <p className="font-semibold">💵 Cash on delivery</p>
          <p className="mt-1 text-leaf-700">Pay each farmer when your order arrives. No card needed.</p>
        </div>
      </div>

      <aside className="card h-fit p-5">
        <h2 className="font-semibold text-leaf-900">
          {groups.length} {groups.length === 1 ? "order" : "orders"} · {items.length} items
        </h2>
        <ul className="mt-4 space-y-2 text-sm">
          {items.map((i) => (
            <li key={i.productId} className="flex justify-between gap-2 text-stone-600">
              <span className="truncate">
                {i.emoji} {i.name} × {i.quantity}
              </span>
              <span className="tabular-nums">{rupees(i.pricePaise * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-between border-t border-soil-200 pt-3 font-semibold text-leaf-900">
          <span>Total incl. delivery</span>
          <span className="tabular-nums">{rupees(total)}</span>
        </div>
        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <button className="btn-primary mt-5 w-full" disabled={busy}>
          {busy ? "Placing order…" : "Place order"}
        </button>
      </aside>
    </form>
  );
}
