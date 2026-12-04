import { notFound } from "next/navigation";
import { ProductCard } from "@/components/ProductCard";
import { EmptyState } from "@/components/ui";
import { toId } from "@/lib/api";
import { getFarm, listProducts } from "@/lib/queries";
import { getSession } from "@/lib/session";

export default async function FarmPage({ params }: { params: Promise<{ id: string }> }) {
  const id = toId((await params).id);
  const farm = id === null ? undefined : await getFarm(id);
  if (!farm) notFound();
  const [products, user] = await Promise.all([listProducts({ farmerId: farm.user_id }), getSession()]);

  return (
    <div className="container-page py-10">
      <div className="card bg-gradient-to-br from-leaf-50 to-white p-8">
        <p className="text-4xl">🧑‍🌾</p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-leaf-900">{farm.farm_name}</h1>
        <p className="text-stone-500">
          Run by {farm.farmer_name} · {farm.location}
        </p>
        {farm.verified === 1 && <p className="mt-2 text-sm font-semibold text-leaf-600">✔︎ Verified by Farmingle</p>}
        {farm.bio && <p className="mt-4 max-w-2xl text-stone-700">{farm.bio}</p>}
      </div>
      <h2 className="mt-10 font-display text-2xl font-semibold text-leaf-900">Produce from this farm</h2>
      {products.length === 0 ? (
        <div className="mt-4">
          <EmptyState emoji="🌱" title="Nothing listed right now">
            Check back after the next harvest.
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
