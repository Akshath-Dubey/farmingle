import { notFound } from "next/navigation";
import { ProductForm } from "@/components/ProductForm";
import { get, getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import type { Product } from "@/lib/types";

export const metadata = { title: "Edit produce" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const user = (await getSession())!;
  const id = Number((await params).id);
  const product = Number.isInteger(id)
    ? get<Product>(getDb(), "SELECT * FROM products WHERE id = ? AND farmer_id = ?", id, user.id)
    : undefined;
  if (!product) notFound();
  return (
    <div className="container-page py-10">
      <h1 className="heading">Edit {product.name}</h1>
      <ProductForm product={product} />
    </div>
  );
}
