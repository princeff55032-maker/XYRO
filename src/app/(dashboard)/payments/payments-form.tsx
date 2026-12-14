"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Plus,
  CreditCard,
  Pencil,
  Trash2,
  RotateCcw,
  ShieldAlert,
  Mail,
  Check,
  AlertCircle,
  Printer,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  recordPaymentAction,
  updatePaymentAction,
  refundPaymentAction,
  voidPaymentAction,
  sendPaymentInvoiceEmailAction,
} from "../actions";
import { formatCurrency, invoiceNumberFor } from "@/lib/utils";

export function RecordPaymentDialog({
  members,
  plans,
}: {
  members: { id: string; label: string }[];
  plans: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    memberId: "",
    amount: "",
    method: "CASH",
    planId: "",
    notes: "",
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.memberId) {
      setError("Select a member");
      return;
    }
    setError(null);
    setLoading(true);
    const res = await recordPaymentAction({
      memberId: form.memberId,
      amount: form.amount,
      method: form.method,
      planId: form.planId || undefined,
      notes: form.notes || undefined,
    });
    setLoading(false);
    if (!res.ok) {
      setError(res.error ?? "Failed to record payment");
      return;
    }
    setOpen(false);
    setForm({ memberId: "", amount: "", method: "CASH", planId: "", notes: "" });
    router.refresh();
  }

  const inputCls =
    "h-10 w-full rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E] placeholder:text-[#6B5B4D]/60 outline-none transition-colors focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/15";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-9.5 rounded-xl btn-primary">
          <Plus className="h-4 w-4 text-white" />
          Record Inflow
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-left">
            <CreditCard className="h-4.5 w-4.5 text-[#8B5E34]" />
            Record Payment Transaction
          </DialogTitle>
          <DialogDescription className="text-left">
            Attach a membership plan tier to instantly renew or activate the athlete&apos;s validity.
          </DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 font-mono font-medium">
            {error}
          </div>
        )}

        <form onSubmit={onSubmit} className="grid gap-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
              Member *
            </label>
            <Select
              value={form.memberId || undefined}
              onValueChange={(v) => setForm((f) => ({ ...f, memberId: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select member" />
              </SelectTrigger>
              <SelectContent>
                {members.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                Amount (₹) *
              </label>
              <input
                required
                type="number"
                min={0}
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                placeholder="2499"
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                Payment Method
              </label>
              <Select
                value={form.method}
                onValueChange={(v) => setForm((f) => ({ ...f, method: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="UPI">UPI Dynamic Link</SelectItem>
                  <SelectItem value="CARD">Debit / Credit Card</SelectItem>
                  <SelectItem value="BANK_TRANSFER">NEFT / Bank Transfer</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
              Renew / Assign Plan <span className="text-[#6B5B4D] font-normal">(optional)</span>
            </label>
            <Select
              value={form.planId || undefined}
              onValueChange={(v) => setForm((f) => ({ ...f, planId: v }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="No plan attached" />
              </SelectTrigger>
              <SelectContent>
                {plans.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
              Notes
            </label>
            <input
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Transaction ref, invoice note, or promo discount"
              className={inputCls}
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="mt-1 btn-primary h-10 rounded-xl text-white font-bold"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
            {loading ? "Recording transaction…" : "Record Payment Inflow"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Modify Payment Record Dialog                                       */
/* ------------------------------------------------------------------ */

export function ModifyPaymentDialog({
  payment,
}: {
  payment: {
    id: string;
    memberName: string;
    amount: number;
    method: string;
    status: string;
    notes?: string | null;
    paidAt?: string | Date | null;
  };
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  // Dialog Sub-screens
  const [viewMode, setViewMode] = useState<"edit" | "refund" | "void">("edit");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  const initialDate = payment.paidAt
    ? new Date(payment.paidAt).toISOString().split("T")[0]
    : new Date().toISOString().split("T")[0];

  const [form, setForm] = useState({
    amount: payment.amount.toString(),
    method: payment.method,
    status: payment.status,
    notes: payment.notes || "",
    paidAt: initialDate,
  });

  const handleOpen = () => {
    setForm({
      amount: payment.amount.toString(),
      method: payment.method,
      status: payment.status,
      notes: payment.notes || "",
      paidAt: initialDate,
    });
    setError(null);
    setReason("");
    setViewMode("edit");
    setOpen(true);
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await updatePaymentAction({
      paymentId: payment.id,
      amount: form.amount,
      method: form.method,
      status: form.status,
      notes: form.notes || undefined,
      paidAt: form.paidAt || undefined,
    });

    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to update payment record");
      return;
    }

    setOpen(false);
    router.refresh();
  };

  const handleProcessRefund = async () => {
    if (!reason.trim()) {
      setError("Please provide a reason for the refund");
      return;
    }

    setActionLoading(true);
    setError(null);

    const res = await refundPaymentAction({
      paymentId: payment.id,
      reason: reason.trim(),
    });

    setActionLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to process refund");
      return;
    }

    setOpen(false);
    router.refresh();
  };

  const handleProcessVoid = async () => {
    if (!reason.trim()) {
      setError("Please provide a reason to void this transaction");
      return;
    }

    setActionLoading(true);
    setError(null);

    const res = await voidPaymentAction({
      paymentId: payment.id,
      reason: reason.trim(),
    });

    setActionLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to void payment record");
      return;
    }

    setOpen(false);
    router.refresh();
  };

  const inputCls =
    "h-10 w-full rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E] placeholder:text-[#6B5B4D]/60 outline-none transition-colors focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/15";

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        title="Modify Payment Record"
        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#33281E] hover:border-[#8B5E34] hover:text-[#8B5E34] hover:bg-[#FAF9F7] transition cursor-pointer"
      >
        <Pencil className="h-3 w-3 text-[#8B5E34]" />
        <span>Modify</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-left">
              <CreditCard className="h-5 w-5 text-[#8B5E34]" />
              {viewMode === "refund"
                ? "Process Payment Refund"
                : viewMode === "void"
                ? "Void Transaction Entry"
                : "Modify Payment Record"}
            </DialogTitle>
            <DialogDescription className="text-left">
              Member: <strong className="text-[#33281E]">{payment.memberName}</strong> · Record ID:{" "}
              <span className="font-mono">{invoiceNumberFor(payment.id)}</span>
            </DialogDescription>
          </DialogHeader>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Refund Flow */}
          {viewMode === "refund" && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3 text-left animate-fade-up">
              <div className="flex items-start gap-3">
                <RotateCcw className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-amber-950">
                    Authorize Refund of {formatCurrency(payment.amount)}?
                  </h4>
                  <p className="text-[11px] text-amber-800 leading-relaxed mt-0.5">
                    This will mark the record as REFUNDED and create an immutable audit trail entry.
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-mono font-bold text-amber-900 uppercase">
                  Refund Reason *
                </label>
                <input
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Member requested cancellation / accidental duplicate charge"
                  className={inputCls}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-200/60">
                <button
                  type="button"
                  onClick={() => setViewMode("edit")}
                  disabled={actionLoading}
                  className="rounded-lg border border-[#E5D9C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#33281E] hover:bg-[#F3EFEA] transition cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleProcessRefund}
                  disabled={actionLoading || !reason.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-amber-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-800 transition cursor-pointer disabled:opacity-50"
                >
                  {actionLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Confirm Refund</span>
                </button>
              </div>
            </div>
          )}

          {/* Void Flow */}
          {viewMode === "void" && (
            <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4 space-y-3 text-left animate-fade-up">
              <div className="flex items-start gap-3">
                <ShieldAlert className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-xs font-bold text-red-950">
                    Void Transaction Record?
                  </h4>
                  <p className="text-[11px] text-red-800 leading-relaxed mt-0.5">
                    To protect financial integrity, records are soft-voided rather than permanently erased.
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-mono font-bold text-red-900 uppercase">
                  Void Reason *
                </label>
                <input
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Test entry / invalid transaction data"
                  className={inputCls}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-red-200/60">
                <button
                  type="button"
                  onClick={() => setViewMode("edit")}
                  disabled={actionLoading}
                  className="rounded-lg border border-[#E5D9C5] bg-white px-3 py-1.5 text-xs font-semibold text-[#33281E] hover:bg-[#F3EFEA] transition cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleProcessVoid}
                  disabled={actionLoading || !reason.trim()}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 transition cursor-pointer disabled:opacity-50"
                >
                  {actionLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Confirm Void</span>
                </button>
              </div>
            </div>
          )}

          {/* Standard Edit Flow */}
          {viewMode === "edit" && (
            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                  Member
                </label>
                <input
                  disabled
                  value={payment.memberName}
                  className="h-10 w-full rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3 text-xs font-semibold text-[#33281E] opacity-90 cursor-not-allowed"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Amount (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min={0}
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Payment Method
                  </label>
                  <Select
                    value={form.method}
                    onValueChange={(v) => setForm((f) => ({ ...f, method: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CASH">Cash</SelectItem>
                      <SelectItem value="UPI">UPI Dynamic Link</SelectItem>
                      <SelectItem value="CARD">Debit / Credit Card</SelectItem>
                      <SelectItem value="BANK_TRANSFER">NEFT / Bank Transfer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Status
                  </label>
                  <Select
                    value={form.status}
                    onValueChange={(v) => setForm((f) => ({ ...f, status: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="PAID">PAID (Settled)</SelectItem>
                      <SelectItem value="PENDING">PENDING (Awaiting)</SelectItem>
                      <SelectItem value="FAILED">FAILED</SelectItem>
                      <SelectItem value="REFUNDED">REFUNDED</SelectItem>
                      <SelectItem value="PARTIAL">PARTIAL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Payment Date
                  </label>
                  <input
                    type="date"
                    value={form.paidAt}
                    onChange={(e) => setForm((f) => ({ ...f, paidAt: e.target.value }))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                  Notes / Reference ID
                </label>
                <input
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Transaction ref, invoice note, or adjustment note"
                  className={inputCls}
                />
              </div>

              {payment.method === "ONLINE" && (
                <p className="rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3 py-2 text-[11px] text-[#6B5B4D]">
                  This payment came from the online provider. Only the provider webhook can
                  close it. You can still refund or void it.
                </p>
              )}

              <div className="flex items-center justify-between border-t border-[#E5D9C5] pt-4 mt-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setReason("");
                      setViewMode("refund");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Refund</span>
                  </button>
                  <span className="text-gray-300">·</span>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setReason("");
                      setViewMode("void");
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Void</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                    className="h-9 px-4 text-xs font-semibold text-[#6B5B4D]"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={loading || payment.method === "ONLINE"}
                    className="btn-primary h-9 px-5 text-xs font-bold text-white rounded-xl cursor-pointer"
                  >
                    {loading && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                    Save Changes
                  </Button>
                </div>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EmailInvoiceButton({
  paymentId,
}: {
  paymentId: string;
}) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSend = async () => {
    setLoading(true);
    setStatus("idle");
    setFeedback(null);

    const res = await sendPaymentInvoiceEmailAction(paymentId);
    setLoading(false);

    if (res.ok) {
      setStatus("success");
      setFeedback(`Delivered to ${res.data?.recipient || "member"}!`);
      setTimeout(() => {
        setStatus("idle");
        setFeedback(null);
      }, 4500);
    } else {
      setStatus("error");
      setFeedback(res.error || "Failed to send invoice");
      setTimeout(() => {
        setStatus("idle");
        setFeedback(null);
      }, 5000);
    }
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={handleSend}
        disabled={loading}
        title={feedback || "Email Tax Invoice & Receipt to Member"}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50 ${
          status === "success"
            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
            : status === "error"
            ? "border-red-300 bg-red-50 text-red-700"
            : "border-[#E5D9C5] bg-white text-[#33281E] hover:border-[#8B5E34] hover:text-[#8B5E34] hover:bg-[#FAF9F7]"
        }`}
      >
        {loading ? (
          <Loader2 className="h-3 w-3 animate-spin text-[#8B5E34]" />
        ) : status === "success" ? (
          <Check className="h-3 w-3 text-emerald-600" />
        ) : status === "error" ? (
          <AlertCircle className="h-3 w-3 text-red-600" />
        ) : (
          <Mail className="h-3 w-3 text-[#8B5E34]" />
        )}
        <span>
          {loading
            ? "Sending..."
            : status === "success"
            ? "Sent"
            : status === "error"
            ? "Failed"
            : "Email Invoice"}
        </span>
      </button>

      {feedback && (
        <span
          className={`absolute bottom-full right-0 mb-1.5 z-40 whitespace-nowrap rounded-md px-2.5 py-1 text-[10px] font-medium shadow-md ${
            status === "success"
              ? "bg-emerald-900 text-white"
              : "bg-red-900 text-white"
          }`}
        >
          {feedback}
        </span>
      )}
    </div>
  );
}

function escapeReceiptHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function ThermalReceiptButton({
  receipt,
}: {
  receipt: {
    invoiceNumber: string;
    gymName: string;
    gymCode: string;
    gymPhone?: string | null;
    memberName: string;
    amount: number;
    method: string;
    status: string;
    date: string;
    notes?: string | null;
  };
}) {
  const [open, setOpen] = useState(false);

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=360,height=620");
    if (!win) {
      window.print();
      return;
    }
    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt ${escapeReceiptHtml(receipt.invoiceNumber)}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    body { font-family: monospace; font-size: 12px; color: #111; width: 72mm; margin: 0 auto; padding: 8px 0; }
    .center { text-align: center; }
    .line { border-top: 1px dashed #444; margin: 8px 0; }
    .row { display: flex; justify-content: space-between; margin: 4px 0; gap: 8px; }
    .bold { font-weight: bold; }
  </style>
</head>
<body>
  <div class="center">
    <div class="bold" style="font-size:14px;">${escapeReceiptHtml(receipt.gymName)}</div>
    <div>${escapeReceiptHtml(receipt.gymCode)}${receipt.gymPhone ? " · " + escapeReceiptHtml(receipt.gymPhone) : ""}</div>
  </div>
  <div class="line"></div>
  <div class="row"><span>Receipt #</span><span class="bold">${escapeReceiptHtml(receipt.invoiceNumber)}</span></div>
  <div class="row"><span>Date</span><span>${escapeReceiptHtml(receipt.date)}</span></div>
  <div class="row"><span>Member</span><span>${escapeReceiptHtml(receipt.memberName)}</span></div>
  <div class="row"><span>Method</span><span>${escapeReceiptHtml(receipt.method)}</span></div>
  <div class="row"><span>Status</span><span class="bold">${escapeReceiptHtml(receipt.status)}</span></div>
  <div class="line"></div>
  <div class="row bold" style="font-size:14px;"><span>TOTAL</span><span>${escapeReceiptHtml(formatCurrency(receipt.amount))}</span></div>
  ${receipt.notes ? `<div class="line"></div><div>Note: ${escapeReceiptHtml(receipt.notes)}</div>` : ""}
  <div class="line"></div>
  <div class="center">Thank you for training with us!</div>
</body>
</html>`;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Print 80mm Thermal Receipt"
        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#33281E] hover:border-[#8B5E34] hover:text-[#8B5E34] cursor-pointer"
      >
        <Printer className="h-3 w-3 text-[#8B5E34]" />
        <span>Receipt</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-sm">
              <Printer className="h-4 w-4 text-[#8B5E34]" />
              80mm Thermal Receipt
            </DialogTitle>
            <DialogDescription className="text-xs">
              Formatted for standard 58mm / 80mm counter thermal printers.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-dashed border-[#D4C3A9] bg-[#FAF8F5] p-4 font-mono text-xs text-[#33281E] space-y-2">
            <div className="text-center border-b border-dashed border-[#D4C3A9] pb-2">
              <p className="font-bold text-sm">{receipt.gymName}</p>
              <p className="text-[10px] text-[#6B5B4D]">{receipt.gymCode}</p>
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between"><span>Receipt</span><span className="font-bold">{receipt.invoiceNumber}</span></div>
              <div className="flex justify-between"><span>Date</span><span>{receipt.date}</span></div>
              <div className="flex justify-between"><span>Member</span><span>{receipt.memberName}</span></div>
              <div className="flex justify-between"><span>Method</span><span>{receipt.method}</span></div>
              <div className="flex justify-between"><span>Status</span><span>{receipt.status}</span></div>
            </div>
            <div className="flex justify-between border-t border-dashed border-[#D4C3A9] pt-2 text-sm font-bold">
              <span>TOTAL</span>
              <span>{formatCurrency(receipt.amount)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
              Close
            </Button>
            <Button type="button" size="sm" onClick={handlePrint} className="btn-primary text-white">
              <Printer className="h-3.5 w-3.5 mr-1.5" />
              Print Receipt
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
