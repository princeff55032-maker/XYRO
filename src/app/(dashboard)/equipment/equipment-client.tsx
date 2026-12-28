"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Wrench, Trash2, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { formatCurrency, formatDate } from "@/lib/utils";
import { useToast } from "@/components/ui/toast-provider";
import {
  createEquipmentAction,
  updateEquipmentConditionAction,
  deleteEquipmentAction,
} from "../operations-actions";

const CONDITIONS = ["GOOD", "FAIR", "POOR", "MAINTENANCE"] as const;

type EquipmentItem = {
  id: string;
  name: string;
  category: string | null;
  brand: string | null;
  purchaseDate: string | null;
  purchasePrice: number | null;
  condition: string;
  lastMaintenance: string | null;
  nextMaintenance: string | null;
  notes: string | null;
};

export function EquipmentClient({ items }: { items: EquipmentItem[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    category: "",
    brand: "",
    purchasePrice: "",
    condition: "GOOD",
    nextMaintenance: "",
    notes: "",
  });

  const needsAttention = items.filter(
    (i) => i.condition === "MAINTENANCE" || i.condition === "POOR"
  ).length;
  const totalAssetValue = items.reduce((sum, i) => sum + (i.purchasePrice || 0), 0);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createEquipmentAction(form);
      if (!res.ok) {
        setError(res.error || "Failed to add equipment");
        return;
      }
      setOpen(false);
      setForm({
        name: "",
        category: "",
        brand: "",
        purchasePrice: "",
        condition: "GOOD",
        nextMaintenance: "",
        notes: "",
      });
      router.refresh();
    });
  };

  const handleConditionChange = (
    equipmentId: string,
    condition: "GOOD" | "FAIR" | "POOR" | "MAINTENANCE"
  ) => {
    startTransition(async () => {
      const res = await updateEquipmentConditionAction({
        equipmentId,
        condition,
        ...(condition === "GOOD" ? { lastMaintenance: new Date().toISOString() } : {}),
      });
      if (!res.ok) {
        toast(res.error || "Could not update equipment condition.", "error");
        return;
      }
      toast(`Condition updated to ${condition}.`, "success");
      router.refresh();
    });
  };

  const handleDelete = (equipmentId: string) => {
    if (!window.confirm("Remove this equipment record? This cannot be undone.")) return;
    startTransition(async () => {
      const res = await deleteEquipmentAction(equipmentId);
      if (!res.ok) {
        toast(res.error || "Could not delete equipment.", "error");
        return;
      }
      toast("Equipment removed.", "success");
      router.refresh();
    });
  };

  const inputCls =
    "h-10 w-full rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/15";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5D9C5] pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#33281E] tracking-tight">
            Equipment
          </h1>
          <p className="mt-1 text-xs text-[#5C4D40]">
            Track machines, condition status, and maintenance dates.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="h-9.5 rounded-xl btn-primary text-white">
              <Plus className="h-4 w-4 mr-1.5" />
              Add Equipment
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Register Gym Equipment</DialogTitle>
              <DialogDescription>
                Add machines or free-weight assets to track condition and servicing.
              </DialogDescription>
            </DialogHeader>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleCreate} className="grid gap-4">
              <div>
                <label htmlFor="eq-name" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                  Equipment Name *
                </label>
                <input
                  id="eq-name"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Commercial Treadmill #1, Smith Machine..."
                  className={inputCls}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="eq-cat" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                    Category
                  </label>
                  <input
                    id="eq-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Cardio, Strength, Free Weights"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="eq-brand" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                    Brand
                  </label>
                  <input
                    id="eq-brand"
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="Life Fitness, Hammer Strength"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="eq-cond" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                    Condition
                  </label>
                  <select
                    id="eq-cond"
                    value={form.condition}
                    onChange={(e) => setForm({ ...form, condition: e.target.value })}
                    className={inputCls}
                  >
                    {CONDITIONS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="eq-price" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                    Purchase Price (₹)
                  </label>
                  <input
                    id="eq-price"
                    type="number"
                    min="0"
                    value={form.purchasePrice}
                    onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                    placeholder="85000"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="eq-next" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                    Next Service
                  </label>
                  <input
                    id="eq-next"
                    type="date"
                    value={form.nextMaintenance}
                    onChange={(e) => setForm({ ...form, nextMaintenance: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="eq-notes" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                  Notes
                </label>
                <input
                  id="eq-notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Serial number, warranty info, or repair log"
                  className={inputCls}
                />
              </div>

              <Button type="submit" disabled={isPending} className="btn-primary h-10 rounded-xl text-white font-bold">
                {isPending && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                Save Equipment
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#5C4D40]">
            <span>Total Assets</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">{items.length}</p>
          <p className="mt-1 text-[11px] text-[#5C4D40]">Registered machines &amp; gear</p>
        </div>

        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#5C4D40]">
            <span>Needs Servicing</span>
            <AlertTriangle className="h-4 w-4 text-amber-600" />
          </div>
          <p className={`mt-2 font-display text-2xl font-bold tabular-nums ${needsAttention > 0 ? "text-amber-700" : "text-emerald-800"}`}>
            {needsAttention}
          </p>
          <p className="mt-1 text-[11px] text-[#5C4D40]">Poor or maintenance status</p>
        </div>

        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#5C4D40]">
            <span>Asset Value</span>
            <Wrench className="h-4 w-4 text-[#8B5E34]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">
            {formatCurrency(totalAssetValue)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C4D40]">Recorded purchase cost</p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E5D9C5] bg-white px-6 py-16 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
            <Wrench className="h-5 w-5" />
          </div>
          <p className="font-display text-base font-bold text-[#33281E]">No equipment logged yet</p>
          <p className="max-w-sm text-xs text-[#5C4D40]">
            Add treadmills, racks, and strength stations to stay on top of preventive maintenance.
          </p>
          <Button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-2 h-9.5 rounded-xl btn-primary text-white"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Add Equipment
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col justify-between rounded-2xl border border-[#E5D9C5] bg-white p-5 transition-colors hover:border-[#8B5E34]">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#33281E]">{item.name}</h3>
                    <p className="text-xs text-[#5C4D40]">
                      {[item.brand, item.category].filter(Boolean).join(" · ") || "General Floor Equipment"}
                    </p>
                  </div>
                  <Badge
                    variant={
                      item.condition === "GOOD"
                        ? "success"
                        : item.condition === "FAIR"
                        ? "secondary"
                        : item.condition === "MAINTENANCE"
                        ? "warning"
                        : "destructive"
                    }
                    className="font-mono text-[10px]"
                  >
                    {item.condition}
                  </Badge>
                </div>

                <div className="mt-4 space-y-1 text-xs text-[#5C4D40]">
                  {item.purchasePrice !== null && (
                    <p>
                      Cost: <strong className="text-[#33281E]">{formatCurrency(item.purchasePrice)}</strong>
                    </p>
                  )}
                  <p>
                    Last Service:{" "}
                    <strong className="text-[#33281E]">
                      {item.lastMaintenance ? formatDate(item.lastMaintenance) : "Not logged"}
                    </strong>
                  </p>
                  <p>
                    Next Service:{" "}
                    <strong className="text-[#8B5E34]">
                      {item.nextMaintenance ? formatDate(item.nextMaintenance) : "Unscheduled"}
                    </strong>
                  </p>
                  {item.notes && <p className="pt-1 italic text-[11px]">{item.notes}</p>}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E5D9C5] pt-3">
                <select
                  aria-label={`Condition for ${item.name}`}
                  value={item.condition}
                  disabled={isPending}
                  onChange={(e) =>
                    handleConditionChange(
                      item.id,
                      e.target.value as "GOOD" | "FAIR" | "POOR" | "MAINTENANCE"
                    )
                  }
                  className="h-8 rounded-lg border border-[#E5D9C5] bg-[#F9F8F6] px-2 text-[11px] font-semibold text-[#33281E]"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => handleDelete(item.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
