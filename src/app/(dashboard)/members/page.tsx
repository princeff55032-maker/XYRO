import Link from "next/link";
import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { getGymSubscription } from "@/lib/subscriptions";
import { formatDate, daysRemaining, getInitials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Clock, Users } from "lucide-react";
import { AddMemberDialog } from "./members-form";
import { MemberActions } from "./member-actions";
import { MemberDetailDrawer } from "./member-detail-drawer";
import { ExportMembersButton } from "./export-members-button";
import { ImportMembersDialog } from "./import-members-dialog";
import type { Prisma } from "@prisma/client";

type MemberRow = Prisma.MemberGetPayload<{
  include: {
    user: { select: { name: true; email: true; phone: true } };
    assignedTrainer: { include: { user: { select: { name: true } } } };
    memberships: {
      include: { plan: { select: { id: true; name: true; price: true; durationDays: true } } };
    };
  };
}>;
type PlanRow = {
  id: string;
  name: string;
  price: number;
  durationDays: number;
};
type MemberConfig = { maxMembers: number; badge: string };

export const metadata = { title: "Members" };

const PAGE_SIZE = 25;

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; status?: string }>;
}) {
  const session = await requirePagePermission("members.view");
  const gymId = session.user.gymId!;

  const params = await searchParams;
  const q = (params.q || "").trim();
  const statusFilter = (params.status || "all").toLowerCase();
  const page = Math.max(1, Number.parseInt(params.page || "1", 10) || 1);
  const now = new Date();
  const inSevenDays = new Date(now.getTime() + 7 * 86400000);

  const statusWhere: Prisma.MemberWhereInput =
    statusFilter === "active"
      ? { isActive: true, memberships: { some: { status: "ACTIVE" } } }
      : statusFilter === "expiring"
      ? { memberships: { some: { status: "ACTIVE", endDate: { gte: now, lte: inSevenDays } } } }
      : statusFilter === "expired"
      ? { memberships: { some: { status: "EXPIRED" } } }
      : {};

  const where: Prisma.MemberWhereInput = {
    gymId,
    deletedAt: null,
    ...statusWhere,
    ...(q
      ? {
          OR: [
            { memberId: { contains: q, mode: "insensitive" as const } },
            { user: { name: { contains: q, mode: "insensitive" as const } } },
            { user: { email: { contains: q, mode: "insensitive" as const } } },
            { user: { phone: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  let config: MemberConfig = { maxMembers: 50, badge: "FREE" };
  let members: MemberRow[] = [];
  let plans: PlanRow[] = [];
  let totalCount = 0;
  let filteredCount = 0;

  try {
    const subRes = await getGymSubscription(gymId);
    config = subRes.config;

    const results = await Promise.all([
      prisma.member.findMany({
        where,
        include: {
          user: { select: { name: true, email: true, phone: true } },
          memberships: {
            include: { plan: { select: { id: true, name: true, price: true, durationDays: true } } },
            orderBy: { endDate: "desc" },
            take: 1,
          },
          assignedTrainer: { include: { user: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
      prisma.membershipPlan.findMany({
        where: { gymId, deletedAt: null, isActive: true },
        select: { id: true, name: true, price: true, durationDays: true },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.member.count({ where: { gymId, deletedAt: null } }),
      prisma.member.count({ where }),
    ]);
    members = results[0];
    plans = results[1].map((plan) => ({
      id: plan.id,
      name: plan.name,
      price: Number(plan.price),
      durationDays: plan.durationDays,
    }));
    totalCount = results[2];
    filteredCount = results[3];
  } catch (err) {
    console.error("[MembersPage Fetch Error]:", err);
  }

  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));
  const pageHref = (target: number, nextStatus = statusFilter) => {
    const query = new URLSearchParams();
    if (q) query.set("q", q);
    if (nextStatus && nextStatus !== "all") query.set("status", nextStatus);
    if (target > 1) query.set("page", String(target));
    const suffix = query.toString();
    return suffix ? `/members?${suffix}` : "/members";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5D9C5] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#33281E]">Member Directory</h1>
            <Badge variant="outline" className="font-mono text-[10px] border-[#E5D9C5] bg-white text-[#8B5E34]">
              {totalCount} / {config.maxMembers === 999999 ? "∞" : config.maxMembers} ({config.badge})
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-[#5C4D40]">
            {totalCount} registered member{totalCount === 1 ? "" : "s"} across active and paused tiers
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <form action="/members" className="flex items-center gap-2">
            {statusFilter !== "all" && (
              <input type="hidden" name="status" value={statusFilter} />
            )}
            <label htmlFor="member-search" className="sr-only">
              Search members
            </label>
            <input
              id="member-search"
              name="q"
              defaultValue={q}
              placeholder="Search name, phone or member ID"
              className="h-9.5 w-56 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/15"
            />
            <Button type="submit" variant="outline" className="h-9.5 rounded-xl border-[#E5D9C5] text-xs">
              Search
            </Button>
          </form>
          <ExportMembersButton
            data={members.map((m) => {
              const active = m.memberships[0];
              return {
                id: m.id,
                memberId: m.memberId,
                name: m.user?.name || "Member",
                email: m.user?.email || "—",
                phone: m.user?.phone || null,
                planName: active?.plan?.name || "None",
                expiryDate: active ? formatDate(active.endDate) : "—",
                trainerName: m.assignedTrainer?.user?.name || "None",
                status: m.isActive ? "Active" : "Inactive",
                joinDate: formatDate(m.joinDate),
              };
            })}
          />
          <ImportMembersDialog />
          <AddMemberDialog plans={plans} />
        </div>
      </div>

      {/* Saved Segment Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: "all", label: "All Members" },
          { key: "active", label: "Active Plans" },
          { key: "expiring", label: "Expiring in 7d" },
          { key: "expired", label: "Expired" },
        ].map((tab) => {
          const active = statusFilter === tab.key;
          return (
            <Link
              key={tab.key}
              href={pageHref(1, tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-[#8B5E34] text-white shadow-xs"
                  : "border border-[#E5D9C5] bg-white text-[#5C4D40] hover:border-[#8B5E34] hover:text-[#33281E]"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      {members.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E5D9C5] bg-white px-4 py-16 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
            <Users className="h-5 w-5" />
          </div>
          {q || statusFilter !== "all" ? (
            <>
              <p className="font-display text-base font-bold text-[#33281E]">No matching members</p>
              <p className="max-w-sm text-xs text-[#5C4D40]">
                Try a different search term or reset your status filter to view all registered members.
              </p>
              <Link
                href="/members"
                className="mt-2 inline-flex min-h-[40px] items-center rounded-xl border border-[#E5D9C5] bg-white px-4 text-xs font-semibold text-[#33281E] hover:bg-[#F3EFEA]"
              >
                Clear filters
              </Link>
            </>
          ) : (
            <>
              <p className="font-display text-base font-bold text-[#33281E]">No members enrolled yet</p>
              <p className="max-w-sm text-xs text-[#5C4D40]">
                Import your existing members from CSV or enroll your first member to issue a 30-second QR pass.
              </p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
                <ImportMembersDialog />
                <AddMemberDialog plans={plans} />
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
          {/* Mobile Stacked Cards */}
          <div className="divide-y divide-[#E5D9C5] md:hidden">
            {members.map((m) => {
              const active = m.memberships[0];
              const days = active ? daysRemaining(active.endDate) : 0;
              return (
                <div key={m.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <MemberDetailDrawer
                      member={{
                        id: m.id,
                        memberId: m.memberId,
                        name: m.user?.name || "Member",
                        email: m.user?.email || "",
                        phone: m.user?.phone || "",
                        gender: m.gender,
                        timeSlot: m.timeSlot,
                        address: m.address,
                        notes: m.notes,
                        joinDate: m.joinDate.toISOString(),
                        isActive: m.isActive,
                        trainerName: m.assignedTrainer?.user?.name || null,
                        planName: active?.plan?.name || null,
                        endDate: active ? active.endDate.toISOString() : null,
                        daysLeft: days,
                      }}
                    >
                      <button
                        type="button"
                        className="flex min-w-0 items-center gap-3 text-left cursor-pointer"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#8B5E34] text-xs font-bold text-white">
                          {getInitials(m.user?.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#33281E]">
                            {m.user?.name || "Member"}
                          </p>
                          <p className="font-mono text-[11px] font-semibold text-[#8B5E34]">
                            {m.memberId}
                          </p>
                        </div>
                      </button>
                    </MemberDetailDrawer>
                    <Badge variant={m.isActive ? "success" : "destructive"} className="shrink-0 text-[10px]">
                      {m.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C4D40]">
                    <span>
                      {active ? (
                        <>
                          <strong className="text-[#33281E]">{active.plan?.name || "Plan"}</strong> ·{" "}
                          <span className={`font-mono tabular-nums ${days <= 7 ? "font-bold text-red-600" : ""}`}>
                            {days > 0 ? `${days}d left` : "Expired"}
                          </span>
                        </>
                      ) : (
                        "No active plan"
                      )}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">{m.user?.phone || "—"}</span>
                  </div>

                  <div className="flex items-center justify-end border-t border-[#E5D9C5]/70 pt-2.5">
                    <MemberActions
                      memberId={m.id}
                      memberName={m.user?.name || "Member"}
                      memberEmail={m.user?.email || ""}
                      memberPhone={m.user?.phone || ""}
                      memberGender={m.gender}
                      timeSlot={m.timeSlot}
                      address={m.address}
                      notes={m.notes}
                      isActive={m.isActive}
                      activeMembership={
                        active
                          ? {
                              id: active.id,
                              planId: active.planId,
                              planName: active.plan?.name || "Plan",
                              status: active.status,
                              startDate: active.startDate,
                              endDate: active.endDate,
                              daysRemaining: days,
                              autoRenew: active.autoRenew,
                            }
                          : null
                      }
                      plans={plans}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-xs">
              <thead className="sticky top-0 z-10 bg-[#F9F8F6]">
                <tr className="border-b border-[#E5D9C5]">
                  <th className="h-10 px-4 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Member</th>
                  <th className="h-10 px-3 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Member ID</th>
                  <th className="h-10 px-3 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Contact</th>
                  <th className="h-10 px-3 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Active Plan</th>
                  <th className="h-10 px-3 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Validity</th>
                  <th className="h-10 px-3 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Coach</th>
                  <th className="h-10 px-3 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Status</th>
                  <th className="h-10 px-4 text-right font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5D9C5]">
                {members.map((m) => {
                  const active = m.memberships[0];
                  const days = active ? daysRemaining(active.endDate) : 0;
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-[#FAF9F7]">
                      <td className="px-4 py-3">
                        <MemberDetailDrawer
                          member={{
                            id: m.id,
                            memberId: m.memberId,
                            name: m.user?.name || "Member",
                            email: m.user?.email || "",
                            phone: m.user?.phone || "",
                            gender: m.gender,
                            timeSlot: m.timeSlot,
                            address: m.address,
                            notes: m.notes,
                            joinDate: m.joinDate.toISOString(),
                            isActive: m.isActive,
                            trainerName: m.assignedTrainer?.user?.name || null,
                            planName: active?.plan?.name || null,
                            endDate: active ? active.endDate.toISOString() : null,
                            daysLeft: days,
                          }}
                        >
                          <button
                            type="button"
                            className="flex items-center gap-3 text-left group cursor-pointer"
                          >
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#8B5E34] text-[11px] font-bold text-white shadow-xs">
                              {getInitials(m.user?.name)}
                            </div>
                            <div>
                              <p className="font-bold text-[#33281E] group-hover:text-[#8B5E34] group-hover:underline">
                                {m.user?.name || "Member"}
                              </p>
                              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                <span className="font-mono text-[10px] text-[#5C4D40]">Joined {formatDate(m.joinDate)}</span>
                                {m.timeSlot && (
                                  <span className="inline-flex items-center gap-1 rounded-md border border-[#E5D9C5] bg-[#F9F8F6] px-1.5 py-0.5 text-[9px] font-semibold text-[#8B5E34]">
                                    <Clock className="h-2.5 w-2.5" />
                                    {m.timeSlot}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        </MemberDetailDrawer>
                      </td>
                      <td className="px-3 py-3 font-mono font-bold text-[#8B5E34]">{m.memberId}</td>
                      <td className="px-3 py-3 text-[11px]">
                        <p className="text-[#33281E]">{m.user?.email || "—"}</p>
                        <p className="font-mono text-[10px] text-[#6B5B4D]">{m.user?.phone || "—"}</p>
                      </td>
                      <td className="px-3 py-3">
                        {active ? (
                          <Badge variant="outline" className="font-mono font-bold text-[#8B5E34]">
                            {active.plan?.name || "Plan"}
                          </Badge>
                        ) : (
                          <span className="text-[#6B5B4D] text-[11px]">No active plan</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-[11px]">
                        {active ? (
                          <div>
                            <p className="font-mono font-semibold text-[#33281E]">{formatDate(active.endDate)}</p>
                            <p className={`font-mono text-[10px] ${days <= 7 ? "text-red-600 font-bold" : "text-[#6B5B4D]"}`}>
                              {days > 0 ? `${days}d remaining` : "Expired"}
                            </p>
                          </div>
                        ) : (
                          <span className="text-[#6B5B4D]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-[11px] text-[#6B5B4D]">
                        {m.assignedTrainer?.user?.name ? m.assignedTrainer.user.name : <span className="text-gray-400">Unassigned</span>}
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={m.isActive ? "success" : "destructive"}>
                          {m.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <MemberActions
                          memberId={m.id}
                          memberName={m.user?.name || "Member"}
                          memberEmail={m.user?.email || ""}
                          memberPhone={m.user?.phone || ""}
                          memberGender={m.gender}
                          timeSlot={m.timeSlot}
                          address={m.address}
                          notes={m.notes}
                          isActive={m.isActive}
                          activeMembership={
                            active
                              ? {
                                  id: active.id,
                                  planId: active.planId,
                                  planName: active.plan?.name || "Plan",
                                  status: active.status,
                                  startDate: active.startDate,
                                  endDate: active.endDate,
                                  daysRemaining: days,
                                  autoRenew: active.autoRenew,
                                }
                              : null
                          }
                          plans={plans}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5D9C5] px-4 py-3 text-xs">
              <span className="text-[#5C4D40]">
                Page {page} of {totalPages} · {filteredCount} matching member{filteredCount === 1 ? "" : "s"}
              </span>
              <div className="flex items-center gap-2">
                {page > 1 && (
                  <Link
                    href={pageHref(page - 1)}
                    className="rounded-xl border border-[#E5D9C5] bg-white px-3 py-1.5 font-semibold text-[#33281E] hover:bg-[#F3EFEA]"
                  >
                    Previous
                  </Link>
                )}
                {page < totalPages && (
                  <Link
                    href={pageHref(page + 1)}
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
