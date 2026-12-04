import { ProductForm } from "@/components/ProductForm";

export const metadata = { title: "List new produce" };

export default function NewProductPage() {
  return (
    <div className="container-page py-10">
      <h1 className="heading">List new produce</h1>
      <p className="mt-1 text-stone-500">It appears in the market as soon as you save.</p>
      <ProductForm />
    </div>
  );
}
