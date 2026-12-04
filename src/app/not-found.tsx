import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page flex flex-col items-center py-24 text-center">
      <p className="text-6xl">🥀</p>
      <h1 className="heading mt-4">This page wilted</h1>
      <p className="mt-2 text-stone-500">We couldn&apos;t find what you were looking for.</p>
      <Link href="/market" className="btn-primary mt-6">
        Back to the market
      </Link>
    </div>
  );
}
