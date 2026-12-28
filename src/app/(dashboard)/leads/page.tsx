import Link from "next/link";
import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { LeadsClient } from "./leads-client";
import type { Prisma } from "@prisma/client";

type LeadRow = Prisma.LeadGetPayload<Prisma.LeadDefaultArgs>;
type PlanRow = Prisma.MembershipPlanGetPayload<{ select: { id: true; name: true } }>;

export const metadata = { title: "Leads" };

const PAGE_SIZE = 25;

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await requirePagePermission("leads.manage");
  const gymId = session.user.gymId!;
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);

  let leads: LeadRow[] = [];
  let plans: PlanRow[] = [];
  let leadCount = 0;

  try {
    const results = await Promise.all([
      prisma.lead.findMany({
        where: { gymId },
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
      prisma.membershipPlan.findMany({
        where: { gymId, deletedAt: null, isActive: true },
        select: { id: true, name: true },
      }),
      prisma.lead.count({ where: { gymId } }),
    ]);
    leads = results[0];
    plans = results[1];
    leadCount = results[2];
  } catch (err) {
    console.error("[LeadsPage Fetch Error]:", err);
  }

  const totalPages = Math.max(1, Math.ceil(leadCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5D9C5] pb-4">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#33281E]">Leads</h1>
        <p className="mt-1 text-xs text-[#5C4D40]">
          Track prospective visitors, free trial bookings, and convert inquiries into paying members.
        </p>
      </div>

      <LeadsClient leads={leads} plans={plans} />

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5D9C5] bg-white px-4 py-3 text-xs">
          <span className="text-[#5C4D40] tabular-nums">
            Page {page} of {totalPages} · {leadCount} lead{leadCount === 1 ? "" : "s"}
          </span>
          <div className="flex items-center gap-2">
            {page > 1 && (
              <Link
                href={page === 2 ? "/leads" : `/leads?page=${page - 1}`}
                className="rounded-xl border border-[#E5D9C5] bg-white px-3 py-1.5 font-semibold text-[#33281E] hover:bg-[#F3EFEA]"
              >
                Previous
              </Link>
            )}
            {page < totalPages && (
              <Link
                href={`/leads?page=${page + 1}`}
                className="rounded-xl border border-[#E5D9C5] bg-white px-3 py-1.5 font-semibold text-[#33281E] hover:bg-[#F3EFEA]"
              >
                Next
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
