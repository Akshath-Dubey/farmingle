import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { EmptyState } from "@/components/ui";
import { listProducts, type ProductFilters } from "@/lib/queries";
import { getSession } from "@/lib/session";
import { CATEGORIES } from "@/lib/types";

export const metadata = { title: "Market" };

type SP = Promise<Record<string, string | undefined>>;

export default async function MarketPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const sort = (["newest", "price_asc", "price_desc", "rating"] as const).find((s) => s === sp.sort) ?? "newest";
  const category = CATEGORIES.find((c) => c === sp.category);
  const filters: ProductFilters = { q: sp.q?.trim() || undefined, category, organic: sp.organic === "1", sort };
  const products = await listProducts(filters);
  const user = await getSession();

  const href = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = { q: filters.q, category, organic: sp.organic, sort: sp.sort, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) next.set(k, v);
    const s = next.toString();
    return s ? `/market?${s}` : "/market";
  };

  return (
    <div className="container-page py-10">
      <h1 className="heading">The market</h1>
      <p className="mt-1 text-stone-500">Fresh produce listed directly by farmers.</p>

      <form className="mt-6 flex flex-col gap-3 sm:flex-row" action="/market">
        <input name="q" defaultValue={filters.q} placeholder="Search tomatoes, honey, farm name…" className="input sm:flex-1" />
        {category && <input type="hidden" name="category" value={category} />}
        <select name="sort" defaultValue={sort} className="input sm:w-48">
          <option value="newest">Newest</option>
          <option value="rating">Top rated</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
        </select>
        <label className="flex items-center gap-2 rounded-xl border border-soil-200 bg-white px-3.5 text-sm">
          <input type="checkbox" name="organic" value="1" defaultChecked={filters.organic} className="accent-leaf-600" />
          Organic only
        </label>
        <button className="btn-primary">Search</button>
      </form>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        <Link
          href={href({ category: undefined })}
          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${!category ? "bg-leaf-600 text-white ring-leaf-600" : "bg-white text-stone-600 ring-soil-200"}`}
        >
          All
        </Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c}
            href={href({ category: c })}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${category === c ? "bg-leaf-600 text-white ring-leaf-600" : "bg-white text-stone-600 ring-soil-200"}`}
          >
            {c}
          </Link>
        ))}
      </div>

      <p className="mt-6 text-sm text-stone-500">
        {products.length} {products.length === 1 ? "product" : "products"}
      </p>
      {products.length === 0 ? (
        <div className="mt-4">
          <EmptyState emoji="🔍" title="Nothing matches that search">
            Try a different word or <Link href="/market" className="font-semibold text-leaf-700 underline">clear the filters</Link>.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} p={p} showCart={!user || user.role === "consumer"} />
          ))}
        </div>
      )}
    </div>
  );
}
