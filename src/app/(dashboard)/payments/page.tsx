import Link from "next/link";
import { CreditCard } from "lucide-react";
import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { formatCurrency, formatDate, invoiceNumberFor } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { RecordPaymentDialog, ModifyPaymentDialog, EmailInvoiceButton, ThermalReceiptButton } from "./payments-form";
import { ExportPaymentsButton } from "./export-payments-button";
import { ExportTallyGstButtons } from "./export-tally-button";
import type { Prisma } from "@prisma/client";

type PaymentRow = Prisma.PaymentGetPayload<{
  include: { member: { include: { user: { select: { name: true } } } } };
}>;
type MemberRow = Prisma.MemberGetPayload<{
  include: { user: { select: { name: true } } };
}>;
type PlanRow = Prisma.MembershipPlanGetPayload<{
  select: { id: true; name: true };
}>;
type PaymentTotals = { _sum: { totalAmount: number | null }; _count: number };

export const metadata = { title: "Payments" };

const PAGE_SIZE = 25;

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await requirePagePermission("payments.view");
  const gymId = session.user.gymId!;
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);

  let payments: PaymentRow[] = [];
  let members: MemberRow[] = [];
  let plans: PlanRow[] = [];
  let totals: PaymentTotals | null = null;
  let ledgerCount = 0;
  let gymInfo: { name: string; gymCode: string; phone: string } | null = null;

  try {
    const results = await Promise.all([
      prisma.payment.findMany({
        where: { gymId },
        include: { member: { include: { user: { select: { name: true } } } } },
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
      prisma.member.findMany({
        where: { gymId, isActive: true },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.membershipPlan.findMany({
        where: { gymId, deletedAt: null, isActive: true },
        select: { id: true, name: true },
      }),
      prisma.payment.aggregate({
        where: { gymId, status: "PAID" },
        _sum: { totalAmount: true },
        _count: true,
      }),
      prisma.payment.count({ where: { gymId } }),
      prisma.gym.findUnique({
        where: { id: gymId },
        select: { name: true, gymCode: true, phone: true },
      }),
    ]);
    payments = results[0];
    members = results[1];
    plans = results[2];
    totals = {
      _sum: {
        totalAmount:
          results[3]._sum.totalAmount === null ? null : Number(results[3]._sum.totalAmount),
      },
      _count: results[3]._count,
    };
    ledgerCount = results[4];
    gymInfo = results[5];
  } catch (err) {
    console.error("[PaymentsPage Fetch Error]:", err);
  }

  const totalPages = Math.max(1, Math.ceil(ledgerCount / PAGE_SIZE));

  const memberOptions = members.map((m) => ({
    id: m.id,
    label: `${m.user?.name || "Member"} (${m.memberId})`,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5D9C5] pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#33281E] tracking-tight">
            Payments
          </h1>
          <p className="mt-1 text-xs text-[#5C4D40]">
            Collected:{" "}
            <span className="font-mono font-bold text-[#8B5E34]">
              {formatCurrency(totals?._sum?.totalAmount ?? 0)}
            </span>{" "}
            · {totals?._count || 0} transaction{totals?._count === 1 ? "" : "s"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportTallyGstButtons
            gymName={gymInfo?.name || "XYRO Gym"}
            rows={payments.map((p) => {
              const dt = p.paidAt || p.createdAt;
              const yyyy = dt.getFullYear();
              const mm = String(dt.getMonth() + 1).padStart(2, "0");
              const dd = String(dt.getDate()).padStart(2, "0");
              return {
                invoiceNumber: invoiceNumberFor(p.id),
                date: formatDate(dt),
                tallyDate: `${yyyy}${mm}${dd}`,
                memberName: p.member?.user?.name || "Direct Walk-in",
                baseAmount: Number(p.amount),
                taxAmount: Number(p.tax),
                totalAmount: Number(p.totalAmount),
                method: p.method,
                status: p.status,
              };
            })}
          />
          <ExportPaymentsButton
            data={payments.map((p) => ({
              id: p.id,
              invoiceNumber: invoiceNumberFor(p.id),
              memberName: p.member?.user?.name || "Direct Counter / Walk-in",
              amount: Number(p.amount),
              tax: Number(p.tax),
              totalAmount: Number(p.totalAmount),
              method: p.method,
              status: p.status,
              paidAt: formatDate(p.paidAt || p.createdAt),
            }))}
          />
          <RecordPaymentDialog members={memberOptions} plans={plans} />
        </div>
      </div>

      {payments.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E5D9C5] bg-white px-6 py-16 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
            <CreditCard className="h-5 w-5" />
          </div>
          <p className="font-display text-base font-bold text-[#33281E]">
            No payment transactions recorded yet
          </p>
          <p className="max-w-sm text-xs text-[#5C4D40]">
            Record your first fee payment via UPI, card, or cash to automatically activate membership validity.
          </p>
          <div className="mt-2">
            <RecordPaymentDialog members={memberOptions} plans={plans} />
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
          {/* Mobile Stacked Cards */}
          <div className="divide-y divide-[#E5D9C5] md:hidden">
            {payments.map((p) => (
              <div key={p.id} className="space-y-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#33281E]">
                      {p.member?.user?.name || "Direct Inflow / Counter"}
                    </p>
                    <p className="font-mono text-[11px] text-[#5C4D40] tabular-nums">
                      {p.method.replace("_", " ")} · {formatDate(p.paidAt || p.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-sm font-bold text-emerald-800 tabular-nums">
                      {formatCurrency(p.totalAmount)}
                    </p>
                    <Badge
                      variant={
                        p.status === "PAID"
                          ? "success"
                          : p.status === "PENDING"
                          ? "warning"
                          : "destructive"
                      }
                      className="mt-1 font-mono text-[10px]"
                    >
                      {p.status}
                    </Badge>
                  </div>
                </div>
                {p.notes && <p className="text-xs text-[#5C4D40]">{p.notes}</p>}
                <div className="flex items-center justify-end gap-1.5 border-t border-[#E5D9C5]/70 pt-2">
                  <ThermalReceiptButton
                    receipt={{
                      invoiceNumber: invoiceNumberFor(p.id),
                      gymName: gymInfo?.name || "XYRO Gym",
                      gymCode: gymInfo?.gymCode || "XYRO",
                      gymPhone: gymInfo?.phone,
                      memberName: p.member?.user?.name || "Direct Walk-in",
                      amount: Number(p.totalAmount),
                      method: p.method.replace("_", " "),
                      status: p.status,
                      date: formatDate(p.paidAt || p.createdAt),
                      notes: p.notes,
                    }}
                  />
                  <EmailInvoiceButton paymentId={p.id} />
                  <ModifyPaymentDialog
                    payment={{
                      id: p.id,
                      memberName: p.member?.user?.name || "Direct Walk-in",
                      amount: Number(p.totalAmount),
                      method: p.method,
                      status: p.status,
                      notes: p.notes,
                      paidAt: p.paidAt || p.createdAt,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-10 bg-[#F9F8F6]">
                <tr className="border-b border-[#E5D9C5]">
                  <th className="h-10 px-5 text-left text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                    Member
                  </th>
                  <th className="h-10 px-4 text-left text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                    Amount
                  </th>
                  <th className="h-10 px-4 text-left text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                    Payment Method
                  </th>
                  <th className="h-10 px-4 text-left text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                    Status
                  </th>
                  <th className="h-10 px-4 text-left text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                    Notes
                  </th>
                  <th className="h-10 px-4 text-left text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                    Recorded Date
                  </th>
                  <th className="h-10 px-4 text-right text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D9C5]">
                {payments.map((p) => (
                  <tr key={p.id} className="transition-colors hover:bg-[#FAF9F7]">
                    <td className="px-5 py-3.5 font-semibold text-[#33281E]">
                      {p.member?.user?.name || "Direct Inflow / Counter"}
                    </td>
                    <td className="px-4 py-3.5 font-mono font-bold text-emerald-800">
                      {formatCurrency(p.totalAmount)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="secondary" className="font-mono text-[10px]">
                        {p.method.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          p.status === "PAID"
                            ? "success"
                            : p.status === "PENDING"
                            ? "warning"
                            : "destructive"
                        }
                        className="font-mono text-[10px]"
                      >
                        {p.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-[#5C4D40]">{p.notes || "—"}</td>
                    <td className="px-4 py-3.5 font-mono text-[#5C4D40] tabular-nums">
                      {formatDate(p.paidAt || p.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <ThermalReceiptButton
                          receipt={{
                            invoiceNumber: invoiceNumberFor(p.id),
                            gymName: gymInfo?.name || "XYRO Gym",
                            gymCode: gymInfo?.gymCode || "XYRO",
                            gymPhone: gymInfo?.phone,
                            memberName: p.member?.user?.name || "Direct Walk-in",
                            amount: Number(p.totalAmount),
                            method: p.method.replace("_", " "),
                            status: p.status,
                            date: formatDate(p.paidAt || p.createdAt),
                            notes: p.notes,
                          }}
                        />
                        <EmailInvoiceButton paymentId={p.id} />
                        <ModifyPaymentDialog
                          payment={{
                            id: p.id,
                            memberName: p.member?.user?.name || "Direct Walk-in",
                            amount: Number(p.totalAmount),
                            method: p.method,
                            status: p.status,
                            notes: p.notes,
                            paidAt: p.paidAt || p.createdAt,
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5D9C5] px-4 py-3 text-xs">
              <span className="text-[#5C4D40]">
                Page {page} of {totalPages} · {ledgerCount} transaction{ledgerCount === 1 ? "" : "s"}
              </span>
              <div className="flex items-center gap-2">
                {page > 1 && (
                  <Link
                    href={page === 2 ? "/payments" : `/payments?page=${page - 1}`}
                    className="rounded-xl border border-[#E5D9C5] bg-white px-3 py-1.5 font-semibold text-[#33281E] hover:bg-[#F3EFEA]"
                  >
                    Previous
                  </Link>
                )}
                {page < totalPages && (
                  <Link
                    href={`/payments?page=${page + 1}`}
                    className="rounded-xl border border-[#E5D9C5] bg-white px-3 py-1.5 font-semibold text-[#33281E] hover:bg-[#F3EFEA]"
                  >
                    Next
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
