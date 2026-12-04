"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

type Profile = { farmName: string; location: string; bio: string; phone: string };

export function ProfileForm({ initial }: { initial: Profile }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="card mt-8 max-w-2xl space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        try {
          await api("/api/farmer/profile", "PATCH", form);
          setMsg({ ok: true, text: "Profile saved" });
          router.refresh();
        } catch (err) {
          setMsg({ ok: false, text: (err as Error).message });
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="farmName">
            Farm name
          </label>
          <input id="farmName" className="input" required value={form.farmName} onChange={(e) => setForm({ ...form, farmName: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="location">
            Location
          </label>
          <input id="location" className="input" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="phone">
          Contact mobile
        </label>
        <input id="phone" type="tel" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="9876543210" />
      </div>
      <div>
        <label className="label" htmlFor="bio">
          Your story
        </label>
        <textarea
          id="bio"
          className="input"
          rows={5}
          maxLength={1000}
          value={form.bio}
          onChange={(e) => setForm({ ...form, bio: e.target.value })}
          placeholder="How long you've farmed, what you grow, how you grow it…"
        />
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-leaf-700" : "text-red-600"}`}>{msg.text}</p>}
      <button className="btn-primary" disabled={busy}>
        {busy ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
