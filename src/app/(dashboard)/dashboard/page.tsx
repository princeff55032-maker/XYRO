import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Users,
  IndianRupee,
  Activity,
  Timer,
  ArrowRight,
  UserPlus,
  CreditCard,
  ScanLine,
} from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import prisma from "@/lib/db";
import { StatCard } from "@/components/dashboard/stat-card";
import { RevenueChart } from "@/components/dashboard/revenue-chart";
import { FirstRunChecklist } from "@/components/dashboard/first-run-checklist";
import { formatCurrency, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Overview" };

type DashboardStats = {
  gym_name: string | null;
  gym_code: string | null;
  active_members: number;
  total_members: number;
  new_members: number;
  month_revenue: number;
  month_expenses: number;
  today_revenue: number;
  today_checkins: number;
  total_checkins: number;
  plans_count: number;
  inside_now: number;
  overdue_members: number;
  expiring_soon_count: number;
};

type DailyRevenue = { day: string; revenue: number };

export default async function DashboardPage() {
  const session = await requireTenant();
  const gymId = session.user.gymId;

  if (!gymId) {
    redirect("/register");
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
  const seriesStart = new Date(todayStart.getTime() - 13 * 86400000);

  let gym: { name: string; gymCode: string } | null = null;
  let activeMembers = 0;
  let totalMembers = 0;
  let newMembersThisMonth = 0;
  let monthlyInflow = 0;
  let monthlyExpenses = 0;
  let todayInflow = 0;
  let todayCheckins = 0;
  let totalCheckins = 0;
  let plansCount = 0;
  let currentlyInside = 0;
  let expiringSoon: Array<{
    id: string;
    endDate: Date;
    member: { user: { name: string; email: string; phone: string | null } } | null;
    plan: { name: string } | null;
  }> = [];
  let overdueMembers = 0;
  let expiringSoonCount = 0;
  let recentMembers: Array<{
    id: string;
    memberId: string;
    user: { name: string; email: string; phone: string | null } | null;
  }> = [];
  let recentPayments: Array<{
    id: string;
    method: string;
    paidAt: Date | null;
    totalAmount: number;
    member: { user: { name: string } | null } | null;
  }> = [];
  let absenteeMembers: Array<{
    id: string;
    memberId: string;
    user: { name: string; phone: string | null } | null;
  }> = [];
  const days: { day: string; revenue: number }[] = [];

  try {
    const fourteenDaysAgo = new Date(todayStart.getTime() - 14 * 86400000);
    // Run the three query groups in parallel so they cost one round trip.
    const [statsRows, dailyRevenue, lists] = await Promise.all([
      // 1. One aggregate query for the counters and the gym header.
      prisma.$queryRaw<DashboardStats[]>`
      SELECT
        (SELECT "name" FROM "gyms" WHERE "id" = ${gymId}) AS gym_name,
        (SELECT "gymCode" FROM "gyms" WHERE "id" = ${gymId}) AS gym_code,
        (SELECT COUNT(*) FROM "members" WHERE "gymId" = ${gymId} AND "isActive" = true AND "deletedAt" IS NULL)::int AS active_members,
        (SELECT COUNT(*) FROM "members" WHERE "gymId" = ${gymId} AND "deletedAt" IS NULL)::int AS total_members,
        (SELECT COUNT(*) FROM "members" WHERE "gymId" = ${gymId} AND "deletedAt" IS NULL AND "createdAt" >= ${monthStart})::int AS new_members,
        (SELECT COALESCE(SUM("totalAmount"), 0) FROM "payments" WHERE "gymId" = ${gymId} AND "status" = 'PAID' AND "paidAt" >= ${monthStart})::float8 AS month_revenue,
        (SELECT COALESCE(SUM("amount"), 0) FROM "expenses" WHERE "gymId" = ${gymId} AND "date" >= ${monthStart})::float8 AS month_expenses,
        (SELECT COALESCE(SUM("totalAmount"), 0) FROM "payments" WHERE "gymId" = ${gymId} AND "status" = 'PAID' AND "paidAt" >= ${todayStart})::float8 AS today_revenue,
        (SELECT COUNT(*) FROM "attendance" WHERE "gymId" = ${gymId} AND "date" >= ${todayStart})::int AS today_checkins,
        (SELECT COUNT(*) FROM "attendance" WHERE "gymId" = ${gymId})::int AS total_checkins,
        (SELECT COUNT(*) FROM "membership_plans" WHERE "gymId" = ${gymId} AND "deletedAt" IS NULL)::int AS plans_count,
        (SELECT COUNT(*) FROM "attendance" WHERE "gymId" = ${gymId} AND "date" >= ${todayStart} AND "checkIn" >= ${twoHoursAgo} AND "checkOut" IS NULL)::int AS inside_now,
        (SELECT COUNT(*) FROM "members" m
         WHERE m."gymId" = ${gymId}
           AND m."deletedAt" IS NULL
           AND EXISTS (SELECT 1 FROM "memberships" ms WHERE ms."memberId" = m."id" AND ms."status" = 'EXPIRED')
           AND NOT EXISTS (SELECT 1 FROM "memberships" ms WHERE ms."memberId" = m."id" AND ms."status" = 'ACTIVE' AND ms."endDate" >= ${now})
        )::int AS overdue_members,
        (SELECT COUNT(*) FROM "memberships" ms
         JOIN "members" m ON m."id" = ms."memberId"
         WHERE ms."gymId" = ${gymId}
           AND m."deletedAt" IS NULL
           AND ms."status" = 'ACTIVE'
           AND ms."endDate" >= ${now}
           AND ms."endDate" <= ${new Date(now.getTime() + 7 * 86400000)}
        )::int AS expiring_soon_count
      `,

      // 2. One grouped query for the 14-day revenue chart.
      prisma.$queryRaw<DailyRevenue[]>`
      SELECT to_char(date_trunc('day', "paidAt"), 'YYYY-MM-DD') AS day,
             COALESCE(SUM("totalAmount"), 0)::float8 AS revenue
      FROM "payments"
      WHERE "gymId" = ${gymId} AND "status" = 'PAID' AND "paidAt" >= ${seriesStart}
      GROUP BY 1
      ORDER BY 1
      `,

      // 3. The three small lists in one round trip.
      prisma.$transaction([
      prisma.membership.findMany({
        where: {
          gymId,
          status: "ACTIVE",
          endDate: { gte: now, lte: new Date(now.getTime() + 7 * 86400000) },
        },
        include: {
          member: { include: { user: { select: { name: true, email: true, phone: true } } } },
          plan: { select: { name: true } },
        },
        orderBy: { endDate: "asc" },
        take: 6,
      }),
      prisma.member.findMany({
        where: { gymId, deletedAt: null },
        include: { user: { select: { name: true, email: true, phone: true } } },
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.payment.findMany({
        where: { gymId, status: "PAID" },
        include: { member: { include: { user: { select: { name: true } } } } },
        orderBy: { paidAt: "desc" },
        take: 5,
      }),
      prisma.member.findMany({
        where: {
          gymId,
          deletedAt: null,
          isActive: true,
          createdAt: { lte: fourteenDaysAgo },
          memberships: { some: { status: "ACTIVE" } },
          attendance: { none: { date: { gte: fourteenDaysAgo } } },
        },
        select: {
          id: true,
          memberId: true,
          user: { select: { name: true, phone: true } },
        },
        take: 6,
      }),
      ]),
    ]);

    const stats = statsRows[0];
    const [expiringSoonRes, recentMembersRes, recentPaymentsRes, absenteeRes] = lists;

    if (stats) {
      gym = { name: stats.gym_name || "Gym Workspace", gymCode: stats.gym_code || "XYRO-001" };
      activeMembers = Number(stats.active_members);
      totalMembers = Number(stats.total_members);
      newMembersThisMonth = Number(stats.new_members);
      monthlyInflow = Number(stats.month_revenue);
      monthlyExpenses = Number(stats.month_expenses);
      todayInflow = Number(stats.today_revenue);
      todayCheckins = Number(stats.today_checkins);
      totalCheckins = Number(stats.total_checkins);
      plansCount = Number(stats.plans_count);
      currentlyInside = Number(stats.inside_now);
      overdueMembers = Number(stats.overdue_members);
      expiringSoonCount = Number(stats.expiring_soon_count);
    }

    expiringSoon = expiringSoonRes;
    recentMembers = recentMembersRes;
    absenteeMembers = absenteeRes;
    recentPayments = recentPaymentsRes.map((payment) => ({
      ...payment,
      totalAmount: Number(payment.totalAmount),
    }));

    const revenueByDay = new Map(dailyRevenue.map((row) => [row.day, Number(row.revenue)]));
    for (let i = 13; i >= 0; i--) {
      const d = new Date(todayStart.getTime() - i * 86400000);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;
      days.push({
        day: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
        revenue: revenueByDay.get(key) ?? 0,
      });
    }
  } catch (err) {
    console.error("[DashboardPage Data Load Error]:", err);
  }

  return (
    <div className="space-y-6 max-w-full">
      {/* Command Bar / Section Header */}
      <div className="flex flex-col justify-between gap-3 border-b border-[#E5D9C5] pb-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="font-display text-2xl font-bold text-[#33281E] tracking-tight">
              Overview
            </h1>
            <span className="rounded-full border border-[#E5D9C5] bg-[#F9F8F6] px-2.5 py-0.5 text-[10px] font-bold text-[#8B5E34] font-mono">
              {gym?.gymCode || session.user.gymCode || "XYRO-001"}
            </span>
          </div>
          <p className="text-xs text-[#5C4D40] mt-0.5">
            Daily snapshot for {gym?.name || "your gym"}.
          </p>
        </div>

        {/* Quick Action Commands */}
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/members">
            <Button size="sm" variant="outline" className="h-9 rounded-xl text-xs border-[#E5D9C5] bg-white text-[#33281E] hover:bg-[#F3EFEA]">
              <UserPlus className="h-3.5 w-3.5 text-[#8B5E34]" />
              <span>Add Member</span>
            </Button>
          </Link>
          <Link href="/payments">
            <Button size="sm" variant="outline" className="h-9 rounded-xl text-xs border-[#E5D9C5] bg-white text-[#33281E] hover:bg-[#F3EFEA]">
              <CreditCard className="h-3.5 w-3.5 text-[#8B5E34]" />
              <span>Record Payment</span>
            </Button>
          </Link>
          <Link href="/kiosk">
            <Button size="sm" variant="default" className="btn-primary h-9 rounded-xl text-xs text-white font-semibold">
              <ScanLine className="h-3.5 w-3.5" />
              <span>Open QR Kiosk</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* 3-Step First-Run Setup Checklist (auto-hides once complete) */}
      <FirstRunChecklist
        plansCount={plansCount}
        membersCount={totalMembers}
        totalCheckins={totalCheckins}
      />

      {/* 4 Outcome Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Today's Revenue"
          value={formatCurrency(todayInflow)}
          icon={IndianRupee}
          hint={`MTD: ${formatCurrency(monthlyInflow)} · Net: ${formatCurrency(monthlyInflow - monthlyExpenses)}`}
        />
        <StatCard
          label="Active Members"
          value={activeMembers}
          icon={Users}
          hint={`+${newMembersThisMonth} joined this month`}
        />
        <StatCard
          label="On Floor Now"
          value={`${currentlyInside} Inside`}
          icon={Activity}
          hint={`${todayCheckins} check-ins today`}
        />
        <StatCard
          label="Expiring in 7 Days"
          value={expiringSoonCount}
          icon={Timer}
          hint={`${overdueMembers} expired`}
        />
      </div>

      {/* Main Grid: Revenue Trajectory + Expiring Roster */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Trajectory Area (2 Cols) */}
        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between border-b border-[#E5D9C5] pb-3">
            <div>
              <h2 className="font-mono text-xs font-bold text-[#8B5E34] uppercase tracking-wider">
                Revenue (Last 14 Days)
              </h2>
              <p className="text-[11px] text-[#5C4D40] mt-0.5">Daily recorded payments &amp; renewals</p>
            </div>
            <Link
              href="/payments"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B5E34] hover:underline transition-colors"
            >
              View all <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <RevenueChart data={days} />
        </div>

        {/* Expiring Memberships Window */}
        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6">
          <div className="mb-3.5 flex items-center justify-between border-b border-[#E5D9C5] pb-3">
            <h2 className="font-mono text-xs font-bold text-[#8B5E34] uppercase tracking-widest">
              Expiring Soon
            </h2>
            <Badge variant="warning" className="text-[10px] py-0.5 px-2 font-mono">{expiringSoonCount} Due</Badge>
          </div>

          {expiringSoon.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-xs text-[#5C4D40]">No active plans expiring within 7 days.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {expiringSoon.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3.5 py-2.5 transition-colors hover:border-[#8B5E34]"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#33281E]">
                      {m.member?.user?.name || "Member"}
                    </p>
                    <p className="truncate font-mono text-[10px] text-[#5C4D40]">{m.plan?.name || "Plan"}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] font-bold text-[#8B5E34] bg-white px-2 py-0.5 rounded-full border border-[#E5D9C5]">
                    {formatDate(m.endDate)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Activity Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Recent Member Registrations */}
        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-[#E5D9C5] pb-3">
            <div>
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#8B5E34]">
                Recent Members
              </h3>
              <p className="text-[11px] text-[#5C4D40] mt-0.5">Latest sign-ups in this gym</p>
            </div>
            <Link href="/members" className="text-xs text-[#8B5E34] font-semibold hover:underline">
              View all ({totalMembers})
            </Link>
          </div>

          <div className="divide-y divide-[#E5D9C5]">
            {recentMembers.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <p className="text-xs text-[#5C4D40]">No members added yet.</p>
                <Link
                  href="/members"
                  className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#8B5E34] hover:underline"
                >
                  Enroll your first member <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              recentMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-bold text-[#33281E]">{m.user?.name || "Member"}</p>
                    <p className="font-mono text-[11px] text-[#5C4D40]">{m.user?.phone || m.user?.email || "—"}</p>
                  </div>
                  <span className="font-mono text-[11px] text-[#8B5E34] bg-[#F9F8F6] px-2 py-0.5 rounded-md border border-[#E5D9C5]">
                    {m.memberId}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Payment Transactions */}
        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6">
          <div className="mb-4 flex items-center justify-between border-b border-[#E5D9C5] pb-3">
            <div>
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#8B5E34]">
                Recent Payments
              </h3>
              <p className="text-[11px] text-[#5C4D40] mt-0.5">Latest confirmed payments</p>
            </div>
            <Link href="/payments" className="text-xs text-[#8B5E34] font-semibold hover:underline">
              View all
            </Link>
          </div>

          <div className="divide-y divide-[#E5D9C5]">
            {recentPayments.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <p className="text-xs text-[#5C4D40]">No payments recorded yet.</p>
                <Link
                  href="/payments"
                  className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-[#8B5E34] hover:underline"
                >
                  Record a payment <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            ) : (
              recentPayments.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-bold text-[#33281E]">{p.member?.user?.name || "Walk-in"}</p>
                    <p className="font-mono text-[11px] text-[#5C4D40]">
                      {p.method} · {p.paidAt ? formatDate(p.paidAt) : "Recently"}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    +{formatCurrency(p.totalAmount)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* At-Risk Absentee Radar (14+ Days Inactive) */}
      <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6">
        <div className="mb-4 flex items-center justify-between border-b border-[#E5D9C5] pb-3">
          <div>
            <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-[#8B5E34]">
              At-Risk Absentee Radar (14d Inactive)
            </h3>
            <p className="text-[11px] text-[#5C4D40] mt-0.5">
              Active members with zero check-ins in the last 14 days — follow up before they churn
            </p>
          </div>
          <Badge variant={absenteeMembers.length > 0 ? "warning" : "success"} className="text-[10px] font-mono">
            {absenteeMembers.length} Flagged
          </Badge>
        </div>

        {absenteeMembers.length === 0 ? (
          <p className="py-4 text-center text-xs text-[#5C4D40]">
            All active members have checked in within the last 14 days.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {absenteeMembers.map((m) => (
              <Link
                key={m.id}
                href={`/members?q=${encodeURIComponent(m.memberId)}`}
                className="flex items-center justify-between rounded-2xl border border-[#E5D9C5] bg-[#F9F8F6] px-4 py-3 text-xs transition hover:border-[#8B5E34]"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#33281E]">{m.user?.name || "Member"}</p>
                  <p className="truncate font-mono text-[10px] text-[#5C4D40]">
                    {m.user?.phone || m.memberId}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                  14d+ Away
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
