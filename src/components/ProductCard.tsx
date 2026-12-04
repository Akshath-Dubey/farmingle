import Link from "next/link";
import { rupees } from "@/lib/format";
import type { ProductWithFarm } from "@/lib/types";
import { AddToCart } from "./AddToCart";
import { Badge, Stars } from "./ui";

export function ProductCard({ p, showCart = true }: { p: ProductWithFarm; showCart?: boolean }) {
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg hover:shadow-soil-200/60">
      <Link href={`/product/${p.id}`} className="relative grid h-36 place-items-center bg-gradient-to-br from-leaf-50 to-soil-100">
        <span className="text-6xl transition group-hover:scale-110" aria-hidden>
          {p.emoji}
        </span>
        <div className="absolute left-3 top-3 flex gap-1">
          {p.organic === 1 && <Badge>Organic</Badge>}
          {p.stock > 0 && p.stock < 10 && <Badge tone="sun">Only {p.stock} left</Badge>}
          {p.stock === 0 && <Badge tone="stone">Sold out</Badge>}
        </div>
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <Link href={`/product/${p.id}`} className="font-semibold text-leaf-900 hover:underline">
            {p.name}
          </Link>
          <p className="shrink-0 text-right">
            <span className="font-semibold text-leaf-700">{rupees(p.price_paise)}</span>
            <span className="block text-[11px] text-stone-400">per {p.unit}</span>
          </p>
        </div>
        <Link href={`/farms/${p.farmer_id}`} className="text-xs text-stone-500 hover:text-leaf-700">
          {p.farm_name} {p.verified === 1 && <span title="Verified farm">✔︎</span>} · {p.location}
        </Link>
        <Stars rating={p.avg_rating} count={p.review_count} />
        {showCart && (
          <div className="mt-auto pt-2">
            <AddToCart
              compact
              item={{
                productId: p.id,
                name: p.name,
                emoji: p.emoji,
                unit: p.unit,
                pricePaise: p.price_paise,
                stock: p.stock,
                farmerId: p.farmer_id,
                farmName: p.farm_name,
              }}
            />
          </div>
        )}
      </div>
    </article>
  );
}
