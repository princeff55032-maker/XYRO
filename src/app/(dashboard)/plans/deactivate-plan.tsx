"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { deactivatePlanAction } from "../actions";

export function DeactivatePlanButton({ id, disabled }: { id: string; disabled: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    if (disabled) return;
    if (!confirm("Deactivate this plan? Existing memberships stay valid.")) return;
    setLoading(true);
    setError(null);
    const res = await deactivatePlanAction(id);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to deactivate plan.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-1.5">
      {error && (
        <p role="alert" className="text-[11px] font-medium text-red-700">
          {error}
        </p>
      )}
      <button
        onClick={onClick}
        disabled={disabled || loading}
        title={disabled ? "Has active members" : "Deactivate plan"}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
      >
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        {!loading && <Trash2 className="h-3.5 w-3.5" />}
        Deactivate
      </button>
    </div>
  );
}
