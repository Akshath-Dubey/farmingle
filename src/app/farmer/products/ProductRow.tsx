"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import type { Product } from "@/lib/types";

export function ProductRow({ product: p }: { product: Product }) {
  const router = useRouter();
  const [price, setPrice] = useState(String(p.price_paise / 100));
  const [stock, setStock] = useState(String(p.stock));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const dirty = Number(price) * 100 !== p.price_paise || Number(stock) !== p.stock;

  const patch = async (body: Record<string, unknown>, okText: string) => {
    setBusy(true);
    setMsg(null);
    try {
      await api(`/api/products/${p.id}`, "PATCH", body);
      setMsg({ ok: true, text: okText });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4 p-4">
      <span className="text-4xl">{p.emoji}</span>
      <div className="min-w-40 flex-1">
        <p className="font-semibold text-leaf-900">
          {p.name} {p.organic === 1 && <span className="text-xs font-normal text-leaf-600">· Organic</span>}
        </p>
        <p className="text-xs text-stone-500">
          {p.category} · per {p.unit}
          {p.active === 1 && p.stock === 0 && <span className="ml-1 font-semibold text-red-600">· Sold out</span>}
          {p.active === 1 && p.stock > 0 && p.stock < 10 && <span className="ml-1 font-semibold text-amber-700">· Low stock</span>}
        </p>
        {msg && <p className={`mt-1 text-xs ${msg.ok ? "text-leaf-700" : "text-red-600"}`}>{msg.text}</p>}
      </div>
      <label className="text-xs text-stone-500">
        Price ₹
        <input
          type="number"
          min="0.01"
          step="0.01"
          className="input mt-1 w-24 py-1.5"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
      </label>
      <label className="text-xs text-stone-500">
        Stock
        <input type="number" min="0" step="1" className="input mt-1 w-20 py-1.5" value={stock} onChange={(e) => setStock(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn-primary btn-sm"
          disabled={!dirty || busy}
          onClick={() => patch({ price: Number(price), stock: Number(stock) }, "Saved")}
        >
          Save
        </button>
        <Link href={`/farmer/products/${p.id}/edit`} className="btn-secondary btn-sm">
          Edit
        </Link>
        {p.active ? (
          <button className="btn-danger btn-sm" disabled={busy} onClick={() => patch({ active: false }, "Unlisted")}>
            Unlist
          </button>
        ) : (
          <button className="btn-secondary btn-sm" disabled={busy} onClick={() => patch({ active: true }, "Listed again")}>
            Relist
          </button>
        )}
      </div>
    </div>
  );
}
