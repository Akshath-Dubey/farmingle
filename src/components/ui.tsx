import { STATUS_LABEL } from "@/lib/order-logic";
import type { OrderStatus } from "@/lib/types";

const STATUS_STYLE: Record<OrderStatus, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  accepted: "bg-sky-50 text-sky-800 ring-sky-200",
  packed: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  out_for_delivery: "bg-violet-50 text-violet-800 ring-violet-200",
  delivered: "bg-leaf-50 text-leaf-700 ring-leaf-200",
  cancelled: "bg-stone-100 text-stone-600 ring-stone-200",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Stars({ rating, count }: { rating: number | null; count?: number }) {
  if (rating === null || rating === undefined) return <span className="text-xs text-stone-400">No reviews yet</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-stone-600">
      <span className="text-sun-400" aria-hidden>
        {"★".repeat(Math.round(rating))}
        <span className="text-stone-300">{"★".repeat(5 - Math.round(rating))}</span>
      </span>
      <span className="font-medium">{rating.toFixed(1)}</span>
      {count !== undefined && <span className="text-stone-400">({count})</span>}
      <span className="sr-only">{rating} out of 5 stars</span>
    </span>
  );
}

export function Badge({ children, tone = "leaf" }: { children: React.ReactNode; tone?: "leaf" | "sun" | "stone" }) {
  const tones = {
    leaf: "bg-leaf-50 text-leaf-700 ring-leaf-200",
    sun: "bg-amber-50 text-amber-800 ring-amber-200",
    stone: "bg-stone-100 text-stone-600 ring-stone-200",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function EmptyState({ emoji, title, children }: { emoji: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="text-5xl" aria-hidden>
        {emoji}
      </span>
      <h2 className="font-display text-xl font-semibold text-leaf-900">{title}</h2>
      {children && <div className="max-w-md text-sm text-stone-500">{children}</div>}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="card p-5">
      <p className="text-xs font-medium uppercase tracking-wide text-stone-500">{label}</p>
      <p className="mt-1 font-display text-3xl font-semibold text-leaf-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-stone-400">{hint}</p>}
    </div>
  );
}
