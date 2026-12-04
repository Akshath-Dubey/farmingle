"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

export function VerifyButton({ farmerId, verified }: { farmerId: number; verified: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      className={verified ? "btn-secondary btn-sm" : "btn-primary btn-sm"}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api(`/api/admin/farms/${farmerId}/verify`, "PATCH", { verified: !verified });
          router.refresh();
        } catch (err) {
          alert((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {verified ? "Revoke verification" : "Verify farm"}
    </button>
  );
}
