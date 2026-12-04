import Link from "next/link";
import { listFarms } from "@/lib/queries";

export const metadata = { title: "Farms" };

export default async function FarmsPage() {
  const farms = await listFarms();
  return (
    <div className="container-page py-10">
      <h1 className="heading">Our farmers</h1>
      <p className="mt-1 text-stone-500">Every product on Farmingle is listed by the farm that grew it.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {farms.map((f) => (
          <Link key={f.user_id} href={`/farms/${f.user_id}`} className="card p-6 transition hover:border-leaf-500">
            <p className="font-display text-lg font-semibold text-leaf-900">{f.farm_name}</p>
            <p className="text-sm text-stone-500">
              {f.farmer_name} · {f.location}
            </p>
            {f.verified === 1 ? (
              <p className="mt-2 text-xs font-semibold text-leaf-600">✔︎ Verified by Farmingle</p>
            ) : (
              <p className="mt-2 text-xs font-semibold text-amber-700">Verification pending</p>
            )}
            <p className="mt-3 line-clamp-3 text-sm text-stone-600">{f.bio || "This farm hasn't written a bio yet."}</p>
            <p className="mt-3 text-xs font-semibold text-leaf-700">{f.product_count} products →</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
