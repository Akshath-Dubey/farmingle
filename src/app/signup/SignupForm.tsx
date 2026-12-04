"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function SignupForm({ initialRole }: { initialRole: "consumer" | "farmer" }) {
  const router = useRouter();
  const [role, setRole] = useState(initialRole);
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", farmName: "", location: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <form
      className="card mt-8 space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
          await api("/api/auth/signup", "POST", { ...form, role });
          router.push(role === "farmer" ? "/farmer" : "/market");
          router.refresh();
        } catch (err) {
          setError((err as Error).message);
          setBusy(false);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-2 rounded-full bg-soil-100 p-1" role="radiogroup" aria-label="Account type">
        {(["consumer", "farmer"] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="radio"
            aria-checked={role === r}
            onClick={() => setRole(r)}
            className={`rounded-full py-2 text-sm font-semibold transition ${role === r ? "bg-white text-leaf-700 shadow-sm" : "text-stone-500"}`}
          >
            {r === "consumer" ? "🛒 I want to buy" : "🧑‍🌾 I'm a farmer"}
          </button>
        ))}
      </div>

      <Field id="name" label="Full name" value={form.name} onChange={set("name")} required autoComplete="name" />
      <Field id="email" label="Email" type="email" value={form.email} onChange={set("email")} required autoComplete="email" />
      <Field
        id="password"
        label="Password"
        type="password"
        value={form.password}
        onChange={set("password")}
        required
        minLength={8}
        autoComplete="new-password"
        hint="At least 8 characters"
      />
      <Field id="phone" label="Mobile number (optional)" type="tel" value={form.phone} onChange={set("phone")} placeholder="9876543210" />
      {role === "farmer" && (
        <>
          <Field id="farmName" label="Farm name" value={form.farmName} onChange={set("farmName")} required />
          <Field id="location" label="Farm location" value={form.location} onChange={set("location")} required placeholder="Village, District, State" />
        </>
      )}
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? "Creating account…" : role === "farmer" ? "Start selling" : "Start shopping"}
      </button>
    </form>
  );
}

function Field({ id, label, hint, ...props }: { id: string; label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="input" {...props} />
      {hint && <p className="mt-1 text-xs text-stone-400">{hint}</p>}
    </div>
  );
}
