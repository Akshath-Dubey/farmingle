import Link from "next/link";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  // Only allow same-site relative redirects.
  const safeNext = next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
  return (
    <div className="container-page flex justify-center py-16">
      <div className="w-full max-w-md">
        <h1 className="heading text-center">Welcome back</h1>
        <p className="mt-2 text-center text-stone-500">Log in to order fresh or manage your farm.</p>
        <LoginForm next={safeNext} />
        <p className="mt-6 text-center text-sm text-stone-500">
          New to Farmingle?{" "}
          <Link href="/signup" className="font-semibold text-leaf-700 hover:underline">
            Create an account
          </Link>
        </p>
        <div className="card mt-8 p-4 text-xs text-stone-600">
          <p className="font-semibold text-leaf-900">Demo accounts (password: password123)</p>
          <ul className="mt-2 space-y-1">
            <li>🛒 Consumer: consumer@farmingle.dev</li>
            <li>🧑‍🌾 Farmer: ramesh@farmingle.dev</li>
            <li>🛡️ Admin: admin@farmingle.dev</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
