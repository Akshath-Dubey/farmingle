import Link from "next/link";
import { notFound } from "next/navigation";
import { AddToCart } from "@/components/AddToCart";
import { ReviewForm } from "@/components/ReviewForm";
import { Badge, Stars } from "@/components/ui";
import { toId } from "@/lib/api";
import { formatDate, rupees } from "@/lib/format";
import { canReview, getProduct, getProductReviews } from "@/lib/queries";
import { getSession } from "@/lib/session";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const id = toId((await params).id);
  const p = id === null ? undefined : await getProduct(id);
  if (!p || !p.active) notFound();
  const [reviews, user] = await Promise.all([getProductReviews(p.id), getSession()]);
  const reviewable = user?.role === "consumer" && (await canReview(user.id, p.id));

  return (
    <div className="container-page py-10">
      <Link href="/market" className="text-sm text-stone-500 hover:text-leaf-700">
        ← Back to market
      </Link>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div className="card grid aspect-square place-items-center bg-gradient-to-br from-leaf-50 to-soil-100 text-[9rem]">
          <span aria-hidden>{p.emoji}</span>
        </div>
        <div>
          <div className="flex flex-wrap gap-2">
            <Badge tone="stone">{p.category}</Badge>
            {p.organic === 1 && <Badge>Organic</Badge>}
          </div>
          <h1 className="mt-3 font-display text-4xl font-semibold text-leaf-900">{p.name}</h1>
          <div className="mt-2">
            <Stars rating={p.avg_rating} count={p.review_count} />
          </div>
          <p className="mt-5 text-3xl font-semibold text-leaf-700">
            {rupees(p.price_paise)} <span className="text-base font-normal text-stone-500">/ {p.unit}</span>
          </p>
          <p className="mt-1 text-sm text-stone-500">
            {p.stock > 0 ? `${p.stock} ${p.unit === "kg" ? "kg" : "units"} available` : "Currently sold out"}
          </p>
          <p className="mt-5 text-stone-700">{p.description}</p>

          <div className="mt-6">
            {!user || user.role === "consumer" ? (
              <AddToCart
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
            ) : (
              <p className="text-sm text-stone-500">Log in as a consumer to buy this product.</p>
            )}
          </div>

          <Link href={`/farms/${p.farmer_id}`} className="card mt-8 flex items-center gap-4 p-4 hover:border-leaf-500">
            <span className="text-3xl">🧑‍🌾</span>
            <div>
              <p className="font-semibold text-leaf-900">
                {p.farm_name} {p.verified === 1 && <span className="text-xs text-leaf-600">✔︎ Verified farm</span>}
              </p>
              <p className="text-sm text-stone-500">{p.location} · View all produce →</p>
            </div>
          </Link>
        </div>
      </div>

      <section className="mt-14">
        <h2 className="font-display text-2xl font-semibold text-leaf-900">Reviews</h2>
        {reviewable && (
          <div className="mt-4">
            <ReviewForm productId={p.id} />
          </div>
        )}
        {reviews.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">No reviews yet. Buyers can review after delivery.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="card p-4">
                <div className="flex items-center justify-between">
                  <Stars rating={r.rating} />
                  <span className="text-xs text-stone-400">{formatDate(r.created_at)}</span>
                </div>
                {r.comment && <p className="mt-2 text-sm text-stone-700">{r.comment}</p>}
                <p className="mt-2 text-xs text-stone-500">{r.consumer_name}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
