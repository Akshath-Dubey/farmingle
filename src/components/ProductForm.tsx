"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { CATEGORIES, UNITS, type Product } from "@/lib/types";

const EMOJIS = ["🍅", "🧅", "🥔", "🥕", "🌶️", "🍆", "🥒", "🥦", "🥬", "🥗", "🌽", "🍇", "🍎", "🍌", "🥭", "🍊", "🍋", "🍉", "🥥", "🌾", "🍚", "🫘", "🥜", "🥛", "🥚", "🧀", "🍯", "🫚", "🧄", "🌿"];

export function ProductForm({ product }: { product?: Product }) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: product?.name ?? "",
    category: product?.category ?? CATEGORIES[0],
    description: product?.description ?? "",
    price: product ? String(product.price_paise / 100) : "",
    unit: product?.unit ?? "kg",
    stock: product ? String(product.stock) : "",
    organic: product ? product.organic === 1 : false,
    emoji: product?.emoji ?? "🥬",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <form
      className="card mt-8 max-w-2xl space-y-5 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        const body = { ...form, price: Number(form.price), stock: Number(form.stock) };
        try {
          if (product) await api(`/api/products/${product.id}`, "PATCH", body);
          else await api("/api/products", "POST", body);
          router.push("/farmer/products");
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <div>
        <span className="label">Icon</span>
        <div className="flex flex-wrap gap-1.5">
          {EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => set("emoji", em)}
              aria-label={`Use ${em}`}
              aria-pressed={form.emoji === em}
              className={`grid h-10 w-10 place-items-center rounded-xl text-xl transition ${form.emoji === em ? "bg-leaf-100 ring-2 ring-leaf-500" : "bg-soil-50 hover:bg-soil-100"}`}
            >
              {em}
            </button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">
            Product name
          </label>
          <input id="name" className="input" required minLength={2} maxLength={80} value={form.name} onChange={(e) => set("name", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="category">
            Category
          </label>
          <select id="category" className="input" value={form.category} onChange={(e) => set("category", e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="description">
          Description
        </label>
        <textarea
          id="description"
          className="input"
          rows={3}
          maxLength={500}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="How it's grown, when it was harvested, taste…"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="price">
            Price (₹)
          </label>
          <input id="price" type="number" min="0.01" step="0.01" className="input" required value={form.price} onChange={(e) => set("price", e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="unit">
            Per
          </label>
          <select id="unit" className="input" value={form.unit} onChange={(e) => set("unit", e.target.value)}>
            {UNITS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="stock">
            Stock available
          </label>
          <input id="stock" type="number" min="0" step="1" className="input" required value={form.stock} onChange={(e) => set("stock", e.target.value)} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-sm text-stone-700">
        <input type="checkbox" className="h-4 w-4 accent-leaf-600" checked={form.organic} onChange={(e) => set("organic", e.target.checked)} />
        Grown organically (no synthetic pesticides or fertilisers)
      </label>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="flex gap-3">
        <button className="btn-primary" disabled={busy}>
          {busy ? "Saving…" : product ? "Save changes" : "List product"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => router.back()}>
          Cancel
        </button>
      </div>
    </form>
  );
}
