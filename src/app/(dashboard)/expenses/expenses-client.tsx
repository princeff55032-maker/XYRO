"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, TrendingUp, TrendingDown, Wallet, Loader2 } from "lucide-react";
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
import { createExpenseAction, deleteExpenseAction } from "../operations-actions";

const CATEGORIES = ["RENT", "UTILITIES", "SALARY", "MAINTENANCE", "SUPPLIES", "OTHER"] as const;

type ExpenseItem = {
  id: string;
  category: string;
  description: string;
  amount: number;
  date: string;
  notes: string | null;
};

export function ExpensesClient({
  expenses,
  monthRevenue,
  totalRevenue,
  monthExpenses,
  totalExpenses,
}: {
  expenses: ExpenseItem[];
  monthRevenue: number;
  totalRevenue: number;
  monthExpenses: number;
  totalExpenses: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [form, setForm] = useState({
    category: "RENT",
    description: "",
    amount: "",
    date: new Date().toISOString().split("T")[0],
    notes: "",
  });

  const monthNetProfit = monthRevenue - monthExpenses;
  const totalNetProfit = totalRevenue - totalExpenses;

  const filtered =
    categoryFilter === "ALL" ? expenses : expenses.filter((e) => e.category === categoryFilter);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createExpenseAction(form);
      if (!res.ok) {
        setError(res.error || "Failed to save expense");
        return;
      }
      setOpen(false);
      setForm({
        category: "RENT",
        description: "",
        amount: "",
        date: new Date().toISOString().split("T")[0],
        notes: "",
      });
      router.refresh();
    });
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("Delete this expense entry? This cannot be undone.")) return;
    startTransition(async () => {
      const res = await deleteExpenseAction(id);
      if (!res.ok) {
        toast(res.error || "Could not delete expense.", "error");
        return;
      }
      toast("Expense deleted.", "success");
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
            Expenses
          </h1>
          <p className="mt-1 text-xs text-[#5C4D40]">
            Track rent, salaries, utilities, and maintenance against collected revenue.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button className="h-9.5 rounded-xl btn-primary text-white">
              <Plus className="h-4 w-4 mr-1.5" />
              Add Expense
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Expense</DialogTitle>
              <DialogDescription>
                Record a gym expense to calculate net profit.
              </DialogDescription>
            </DialogHeader>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="exp-cat" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                    Category
                  </label>
                  <select
                    id="exp-cat"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className={inputCls}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="exp-amount" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                    Amount (₹) *
                  </label>
                  <input
                    id="exp-amount"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    placeholder="15000"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="exp-desc" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                  Description *
                </label>
                <input
                  id="exp-desc"
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Monthly rent, electricity bill, trainer payout..."
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="exp-date" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                  Expense Date *
                </label>
                <input
                  id="exp-date"
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className={inputCls}
                />
              </div>

              <div>
                <label htmlFor="exp-notes" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                  Notes (Optional)
                </label>
                <input
                  id="exp-notes"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Invoice ref or vendor details"
                  className={inputCls}
                />
              </div>

              <Button type="submit" disabled={isPending} className="btn-primary h-10 rounded-xl text-white font-bold">
                {isPending && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                Save Expense Entry
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#5C4D40]">
            <span>This Month Expenses</span>
            <Wallet className="h-4 w-4 text-[#8B5E34]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">{formatCurrency(monthExpenses)}</p>
          <p className="mt-1 text-[11px] text-[#5C4D40]">vs {formatCurrency(monthRevenue)} revenue</p>
        </div>

        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#5C4D40]">
            <span>This Month Net Profit</span>
            {monthNetProfit >= 0 ? (
              <TrendingUp className="h-4 w-4 text-emerald-700" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-600" />
            )}
          </div>
          <p className={`mt-2 font-display text-2xl font-bold tabular-nums ${monthNetProfit >= 0 ? "text-emerald-800" : "text-red-700"}`}>
            {formatCurrency(monthNetProfit)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C4D40]">Collections minus expenses</p>
        </div>

        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#5C4D40]">
            <span>All-Time Expenses</span>
            <Wallet className="h-4 w-4 text-[#5C4D40]" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">{formatCurrency(totalExpenses)}</p>
          <p className="mt-1 text-[11px] text-[#5C4D40]">{expenses.length} recorded entries</p>
        </div>

        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase text-[#5C4D40]">
            <span>Cumulative Net Profit</span>
            <TrendingUp className="h-4 w-4 text-[#8B5E34]" />
          </div>
          <p className={`mt-2 font-display text-2xl font-bold tabular-nums ${totalNetProfit >= 0 ? "text-emerald-800" : "text-red-700"}`}>
            {formatCurrency(totalNetProfit)}
          </p>
          <p className="mt-1 text-[11px] text-[#5C4D40]">All-time revenue: {formatCurrency(totalRevenue)}</p>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex flex-wrap gap-2">
        {["ALL", ...CATEGORIES].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`rounded-full px-3.5 py-1.5 text-[11px] font-mono font-bold transition cursor-pointer ${
              categoryFilter === cat
                ? "bg-[#8B5E34] text-white"
                : "border border-[#E5D9C5] bg-white text-[#5C4D40] hover:text-[#33281E]"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E5D9C5] bg-white px-6 py-16 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
            <Wallet className="h-5 w-5" />
          </div>
          <p className="font-display text-base font-bold text-[#33281E]">
            {categoryFilter === "ALL" ? "No expenses recorded yet" : `No ${categoryFilter.toLowerCase()} expenses`}
          </p>
          <p className="max-w-sm text-xs text-[#5C4D40]">
            Add rent, staff payroll, utility bills, and maintenance costs to track facility margins.
          </p>
          <Button
            type="button"
            onClick={() => (categoryFilter === "ALL" ? setOpen(true) : setCategoryFilter("ALL"))}
            variant={categoryFilter === "ALL" ? "default" : "outline"}
            className={`mt-2 h-9.5 rounded-xl ${
              categoryFilter === "ALL" ? "btn-primary text-white" : "border-[#E5D9C5] text-[#33281E]"
            }`}
          >
            {categoryFilter === "ALL" ? (
              <>
                <Plus className="mr-1.5 h-4 w-4" />
                Add Expense
              </>
            ) : (
              "Show all categories"
            )}
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
          {/* Mobile Stacked Cards */}
          <div className="divide-y divide-[#E5D9C5] md:hidden">
            {filtered.map((item) => (
              <div key={item.id} className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#33281E]">
                      {item.description}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#5C4D40] tabular-nums">
                      {formatDate(item.date)}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-bold text-red-700 tabular-nums">
                    -{formatCurrency(item.amount)}
                  </p>
                </div>
                {item.notes && <p className="text-xs text-[#5C4D40]">{item.notes}</p>}
                <div className="flex items-center justify-between border-t border-[#E5D9C5]/70 pt-2">
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {item.category}
                  </Badge>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleDelete(item.id)}
                    aria-label={`Delete expense ${item.description}`}
                    className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-10 bg-[#F9F8F6]">
                <tr className="border-b border-[#E5D9C5]">
                  <th className="h-10 px-5 text-left font-mono text-[10px] font-bold uppercase text-[#5C4D40]">Date</th>
                  <th className="h-10 px-4 text-left font-mono text-[10px] font-bold uppercase text-[#5C4D40]">Category</th>
                  <th className="h-10 px-4 text-left font-mono text-[10px] font-bold uppercase text-[#5C4D40]">Description</th>
                  <th className="h-10 px-4 text-left font-mono text-[10px] font-bold uppercase text-[#5C4D40]">Amount</th>
                  <th className="h-10 px-5 text-right font-mono text-[10px] font-bold uppercase text-[#5C4D40]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D9C5]">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAF9F7]">
                    <td className="px-5 py-3.5 font-mono text-[#5C4D40] tabular-nums">{formatDate(item.date)}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant="secondary" className="font-mono text-[10px]">
                        {item.category}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#33281E]">{item.description}</p>
                      {item.notes && <p className="text-[11px] text-[#5C4D40]">{item.notes}</p>}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-red-700 tabular-nums">
                      -{formatCurrency(item.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleDelete(item.id)}
                        aria-label={`Delete expense ${item.description}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
