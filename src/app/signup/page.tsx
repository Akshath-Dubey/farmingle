import Link from "next/link";
import { SignupForm } from "./SignupForm";

export const metadata = { title: "Sign up" };

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role } = await searchParams;
  return (
    <div className="container-page flex justify-center py-16">
      <div className="w-full max-w-md">
        <h1 className="heading text-center">Join Farmingle</h1>
        <p className="mt-2 text-center text-stone-500">Buy straight from farms, or sell your harvest directly.</p>
        <SignupForm initialRole={role === "farmer" ? "farmer" : "consumer"} />
        <p className="mt-6 text-center text-sm text-stone-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-leaf-700 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
