import Link from "next/link";
import { EmptyState } from "@/components/ui";
import { farmerProducts } from "@/lib/queries";
import { getSession } from "@/lib/session";
import { ProductRow } from "./ProductRow";

export const metadata = { title: "My produce" };

export default async function FarmerProductsPage() {
  const user = (await getSession())!;
  const products = await farmerProducts(user.id);
  const active = products.filter((p) => p.active);
  const archived = products.filter((p) => !p.active);

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="heading">My produce</h1>
          <p className="mt-1 text-stone-500">Update stock and prices inline. Changes go live immediately.</p>
        </div>
        <Link href="/farmer/products/new" className="btn-primary">
          + List new produce
        </Link>
      </div>

      {products.length === 0 ? (
        <div className="mt-8">
          <EmptyState emoji="🌱" title="You haven't listed anything yet">
            <Link href="/farmer/products/new" className="btn-primary mt-2">
              List your first product
            </Link>
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="card mt-8 divide-y divide-soil-200">
            {active.map((p) => (
              <ProductRow key={p.id} product={p} />
            ))}
            {active.length === 0 && <p className="p-5 text-sm text-stone-500">No live listings.</p>}
          </div>
          {archived.length > 0 && (
            <>
              <h2 className="mt-10 font-semibold text-stone-500">Unlisted ({archived.length})</h2>
              <div className="card mt-3 divide-y divide-soil-200 opacity-75">
                {archived.map((p) => (
                  <ProductRow key={p.id} product={p} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
