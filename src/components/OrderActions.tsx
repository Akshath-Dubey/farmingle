"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { allowedTransitions, STATUS_LABEL } from "@/lib/order-logic";
import type { OrderStatus, Role } from "@/lib/types";

const VERB: Partial<Record<OrderStatus, string>> = {
  accepted: "Accept order",
  packed: "Mark packed",
  out_for_delivery: "Out for delivery",
  delivered: "Mark delivered",
  cancelled: "Cancel",
};

export function OrderActions({ orderId, status, role }: { orderId: number; status: OrderStatus; role: Role }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const next = allowedTransitions(status, role);
  if (next.length === 0) return null;

  const go = async (to: OrderStatus) => {
    if (to === "cancelled" && !confirm("Cancel this order? Items will be returned to stock.")) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/orders/${orderId}/status`, "PATCH", { status: to });
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {error && <span className="text-red-600">{error}</span>}
      {next.map((to) => (
        <button
          key={to}
          disabled={busy}
          onClick={() => go(to)}
          className={to === "cancelled" ? "btn-danger btn-sm" : "btn-primary btn-sm"}
        >
          {role === "consumer" && to === "cancelled" ? "Cancel order" : (VERB[to] ?? STATUS_LABEL[to])}
        </button>
      ))}
    </div>
  );
}
