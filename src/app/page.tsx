import Link from "next/link";
import { ProductCard } from "@/components/ProductCard";
import { listFarms, listProducts } from "@/lib/queries";
import { getSession } from "@/lib/session";

export default async function HomePage() {
  const [featured, allFarms, user] = await Promise.all([listProducts({ sort: "rating", limit: 8 }), listFarms(), getSession()]);
  const farms = allFarms.slice(0, 3);

  return (
    <>
      <section className="border-b border-soil-200 bg-gradient-to-b from-leaf-50 to-soil-50">
        <div className="container-page grid items-center gap-10 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="mb-4 inline-flex rounded-full bg-white px-3 py-1 text-xs font-semibold text-leaf-700 ring-1 ring-leaf-200">
              🌾 Straight from the farm, no middlemen
            </p>
            <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-leaf-900 sm:text-5xl">
              Fresh groceries, fair prices, <span className="text-leaf-600">real farmers.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-stone-600">
              Farmingle connects you directly with the people who grow your food. Farmers set their own prices and keep
              what they earn. You get produce harvested days, not weeks, ago.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/market" className="btn-primary">
                Shop the market →
              </Link>
              {!user && (
                <Link href="/signup?role=farmer" className="btn-secondary">
                  I&apos;m a farmer
                </Link>
              )}
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-center text-5xl sm:text-6xl" aria-hidden>
            {["🍅", "🥬", "🥕", "🍇", "🥛", "🌾", "🍯", "🥚", "🍊"].map((e, i) => (
              <div key={e} className={`card grid aspect-square place-items-center ${i % 2 ? "translate-y-4" : ""}`}>
                {e}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-16">
        <h2 className="heading text-center">How Farmingle works</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {[
            ["🧑‍🌾", "Farmers list their harvest", "Growers add produce with their own prices and stock, and update it as the harvest comes in."],
            ["🧺", "You order directly", "Browse by farm or category. A cart with produce from several farms is split into one order per farm."],
            ["🚚", "Farm-fresh delivery", "Each farmer accepts, packs and delivers your order. Track every step and pay cash on delivery."],
          ].map(([emoji, title, text]) => (
            <div key={title} className="card p-6">
              <span className="text-4xl">{emoji}</span>
              <h3 className="mt-3 font-semibold text-leaf-900">{title}</h3>
              <p className="mt-1 text-sm text-stone-600">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="container-page pb-16">
        <div className="mb-6 flex items-end justify-between">
          <h2 className="heading">Top-rated this week</h2>
          <Link href="/market" className="text-sm font-semibold text-leaf-700 hover:underline">
            See all →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard key={p.id} p={p} showCart={!user || user.role === "consumer"} />
          ))}
        </div>
      </section>

      <section className="container-page pb-8">
        <h2 className="heading mb-6">Meet the farmers</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {farms.map((f) => (
            <Link key={f.user_id} href={`/farms/${f.user_id}`} className="card p-6 transition hover:border-leaf-500">
              <p className="font-display text-lg font-semibold text-leaf-900">
                {f.farm_name} {f.verified === 1 && <span className="text-sm text-leaf-600">✔︎ Verified</span>}
              </p>
              <p className="text-sm text-stone-500">
                {f.farmer_name} · {f.location}
              </p>
              <p className="mt-3 line-clamp-2 text-sm text-stone-600">{f.bio}</p>
              <p className="mt-3 text-xs font-semibold text-leaf-700">{f.product_count} products →</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
