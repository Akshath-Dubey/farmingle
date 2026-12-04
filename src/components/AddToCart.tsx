"use client";

import { useState } from "react";
import { useCart, type CartItem } from "./CartProvider";

export function AddToCart({ item, compact = false }: { item: Omit<CartItem, "quantity">; compact?: boolean }) {
  const { items, add } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const inCart = items.find((i) => i.productId === item.productId)?.quantity ?? 0;
  const remaining = item.stock - inCart;

  if (item.stock === 0) {
    return (
      <button className="btn-secondary w-full" disabled>
        Sold out
      </button>
    );
  }

  const onAdd = () => {
    add(item, qty);
    setAdded(true);
    setQty(1);
    setTimeout(() => setAdded(false), 1500);
  };

  if (compact) {
    return (
      <button className="btn-primary btn-sm w-full" onClick={onAdd} disabled={remaining <= 0}>
        {added ? "Added ✓" : remaining <= 0 ? "Max in cart" : "Add to cart"}
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <QuantityStepper value={qty} max={Math.max(remaining, 1)} onChange={setQty} />
      <button className="btn-primary" onClick={onAdd} disabled={remaining <= 0}>
        {added ? "Added to cart ✓" : remaining <= 0 ? "All stock is in your cart" : "Add to cart"}
      </button>
      {inCart > 0 && <span className="text-xs text-stone-500">{inCart} in cart</span>}
    </div>
  );
}

export function QuantityStepper({ value, max, onChange }: { value: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className="inline-flex items-center rounded-full border border-soil-200 bg-white">
      <button
        type="button"
        className="h-9 w-9 rounded-full text-lg text-stone-600 hover:bg-soil-100 disabled:opacity-40"
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label="Decrease quantity"
      >
        −
      </button>
      <span className="w-8 text-center text-sm font-semibold tabular-nums">{value}</span>
      <button
        type="button"
        className="h-9 w-9 rounded-full text-lg text-stone-600 hover:bg-soil-100 disabled:opacity-40"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}
