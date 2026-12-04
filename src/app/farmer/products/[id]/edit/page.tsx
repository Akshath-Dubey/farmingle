import { notFound } from "next/navigation";
import { ProductForm } from "@/components/ProductForm";
import { toId } from "@/lib/api";
import { get, getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import type { Product } from "@/lib/types";

export const metadata = { title: "Edit produce" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = (await getSession())!;
  const id = toId((await params).id);
  const product =
    id === null
      ? undefined
      : await get<Product>(await getDb(), "SELECT * FROM products WHERE id = $1 AND farmer_id = $2", id, user.id);
  if (!product) notFound();
  return (
    <div className="container-page py-10">
      <h1 className="heading">Edit {product.name}</h1>
      <ProductForm product={product} />
    </div>
  );
}
