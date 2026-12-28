import prisma from "@/lib/db";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SuperAdminClient } from "./super-admin-client";

export const metadata = {
  title: "Super Admin Platform Control Center — XYRO",
};

export default async function SuperAdminPage() {
  const session = await auth();

  if (!session?.user?.id || session.user.role !== "SUPER_ADMIN") {
    redirect("/dashboard");
  }

  // ── Core counts ──────────────────────────────────────────────
  const [
    gyms,
    membersCount,
    trainersCount,
    paymentsAgg,
    recentUsers,
    totalUsersCount,
    announcements,
    membersList,
    supportTickets,
    auditLogs,
  ] = await Promise.all([
    prisma.gym.findMany({
      where: { deletedAt: null },
      include: {
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            lastLoginAt: true,
          },
        },
        subscription: true,
        payments: {
          where: { status: "PAID" },
          select: { totalAmount: true, paidAt: true, createdAt: true },
        },
        members: {
          where: { deletedAt: null },
          select: { isActive: true, createdAt: true },
        },
        _count: {
          select: {
            members: { where: { deletedAt: null } },
            trainers: { where: { deletedAt: null } },
            payments: true,
            attendance: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.member.count({ where: { isActive: true, deletedAt: null } }),
    prisma.trainer.count({ where: { isActive: true, deletedAt: null } }),
    prisma.payment.aggregate({
      where: { status: "PAID" },
      _sum: { totalAmount: true },
    }),
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.user.count({ where: { deletedAt: null } }),
    prisma.announcement.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        content: true,
        priority: true,
        expiresAt: true,
        createdAt: true,
        gym: { select: { name: true } },
      },
    }),
    prisma.member.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        memberId: true,
        isActive: true,
        joinDate: true,
        createdAt: true,
        timeSlot: true,
        gym: {
          select: {
            id: true,
            name: true,
            gymCode: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            status: true,
          },
        },
        memberships: {
          where: { status: "ACTIVE" },
          take: 1,
          orderBy: { endDate: "desc" },
          select: {
            plan: { select: { name: true } },
            endDate: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 300,
    }),
    prisma.supportTicket.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        gym: { select: { name: true, gymCode: true } },
        user: { select: { name: true, email: true } },
      },
    }),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        user: { select: { name: true, email: true, role: true } },
        gym: { select: { name: true, gymCode: true } },
      },
    }),
  ]);

  // ── Time boundaries ──────────────────────────────────────────
  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const weekStart = new Date(todayStart);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());

  const exactMonthlyActiveUsers = await prisma.user.count({
    where: { deletedAt: null, lastLoginAt: { gte: thisMonthStart } },
  });

  const planMonthlyPrice: Record<string, number> = {
    FREE: 0,
    STARTER: 1499,
    PRO: 3499,
    BUSINESS: 7999,
  };

  // ── SaaS subscription revenue ────────────────────────────────
  const activeSubscriptionStats = gyms.reduce(
    (stats, gym) => {
      const plan = gym.subscription?.plan || "FREE";
      const monthlyRate = Number(gym.subscription?.price ?? 0) || planMonthlyPrice[plan] || 0;
      if (gym.subscription?.status === "ACTIVE" && monthlyRate > 0) {
        return { revenue: stats.revenue + monthlyRate, count: stats.count + 1 };
      }
      return stats;
    },
    { revenue: 0, count: 0 }
  );

  const planDistribution: Record<string, number> = {
    FREE: 0,
    STARTER: 0,
    PRO: 0,
    BUSINESS: 0,
  };
  const planMrr: Record<string, number> = {
    FREE: 0,
    STARTER: 0,
    PRO: 0,
    BUSINESS: 0,
  };

  // ── Per-gym processing ───────────────────────────────────────
  const processedGyms = gyms.map((g) => {
    const totalRev = g.payments.reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);
    const plan = g.subscription?.plan || "FREE";
    planDistribution[plan] = (planDistribution[plan] || 0) + 1;
    if (g.subscription?.status === "ACTIVE") {
      const rate = Number(g.subscription?.price ?? 0) || planMonthlyPrice[plan] || 0;
      planMrr[plan] = (planMrr[plan] || 0) + rate;
    }

    // This month vs last month revenue for per-gym comparison
    const thisMonthRev = g.payments
      .filter((p) => {
        const d = p.paidAt || p.createdAt;
        return d >= thisMonthStart;
      })
      .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);

    const lastMonthRev = g.payments
      .filter((p) => {
        const d = p.paidAt || p.createdAt;
        return d >= lastMonthStart && d <= lastMonthEnd;
      })
      .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);

    // Active vs expired memberships
    const activeMembers = g.members.filter((m) => m.isActive).length;
    const totalMembers = g.members.length;

    // New members this month
    const newMembersThisMonth = g.members.filter(
      (m) => m.createdAt >= thisMonthStart
    ).length;

    // Last payment date
    const paidPayments = g.payments
      .filter((p) => p.paidAt)
      .sort((a, b) => (b.paidAt!.getTime()) - (a.paidAt!.getTime()));
    const lastPaymentDate = paidPayments[0]?.paidAt || null;

    // Gym health score (do not penalize brand-new gyms during their first 14 days)
    const gymAgeDays = Math.floor((now.getTime() - g.createdAt.getTime()) / 86400000);
    const daysSinceLastPayment = lastPaymentDate
      ? Math.floor((now.getTime() - lastPaymentDate.getTime()) / 86400000)
      : gymAgeDays;
    const daysSinceOwnerLogin = g.owner?.lastLoginAt
      ? Math.floor(
          (now.getTime() - g.owner.lastLoginAt.getTime()) / 86400000
        )
      : gymAgeDays;

    let healthStatus: "healthy" | "at_risk" | "inactive" = "healthy";
    if (g.subscription?.status === "EXPIRED") {
      healthStatus = "inactive";
    } else if (gymAgeDays >= 14 && (daysSinceLastPayment > 60 || daysSinceOwnerLogin > 60)) {
      healthStatus = "inactive";
    } else if (gymAgeDays >= 14 && newMembersThisMonth === 0 && daysSinceLastPayment > 30) {
      healthStatus = "at_risk";
    }

    // Composite 0–100 tenant health score (billing + owner activity + growth + usage)
    let healthScore = 100;
    if (g.status !== "ACTIVE") healthScore -= 35;
    if (g.subscription?.status === "EXPIRED") healthScore -= 30;
    if (gymAgeDays >= 14 && daysSinceOwnerLogin > 14) healthScore -= Math.min(25, Math.floor((daysSinceOwnerLogin - 14) * 0.6));
    if (gymAgeDays >= 14 && daysSinceLastPayment > 30) healthScore -= Math.min(25, Math.floor((daysSinceLastPayment - 30) * 0.6));
    if (gymAgeDays >= 14 && newMembersThisMonth === 0) healthScore -= 10;
    if (activeMembers === 0 && gymAgeDays >= 7) healthScore -= 15;
    healthScore = Math.max(5, Math.min(100, healthScore));

    return {
      id: g.id,
      name: g.name,
      gymCode: g.gymCode,
      slug: g.slug,
      email: g.email || "",
      phone: g.phone || "",
      city: g.city,
      state: g.state,
      status: g.status,
      createdAt: g.createdAt,
      owner: g.owner,
      subscription: g.subscription
        ? { ...g.subscription, price: Number(g.subscription.price) }
        : null,
      _count: g._count,
      totalRevenue: totalRev,
      thisMonthRevenue: thisMonthRev,
      lastMonthRevenue: lastMonthRev,
      activeMembers,
      totalMembers,
      newMembersThisMonth,
      lastPaymentDate,
      daysSinceOwnerLogin,
      healthStatus,
      healthScore,
      avgRevenuePerMember:
        activeMembers > 0 ? Math.round(totalRev / activeMembers) : 0,
    };
  });

  // ── Growth metrics ───────────────────────────────────────────
  const newGymsThisMonth = gyms.filter(
    (g) => g.createdAt >= thisMonthStart
  ).length;
  const newGymsLastMonth = gyms.filter(
    (g) => g.createdAt >= lastMonthStart && g.createdAt <= lastMonthEnd
  ).length;

  const allMembers = gyms.flatMap((g) => g.members);
  const newMembersThisMonth = allMembers.filter(
    (m) => m.createdAt >= thisMonthStart
  ).length;
  const newMembersLastMonth = allMembers.filter(
    (m) => m.createdAt >= lastMonthStart && m.createdAt <= lastMonthEnd
  ).length;

  const activeGymsCount = gyms.filter((g) => g.status === "ACTIVE").length;

  // Monthly active users (exact DB count, not capped by recentUsers take: 100)
  const monthlyActiveUsers = exactMonthlyActiveUsers;

  // Revenue periods
  const allPayments = gyms.flatMap((g) => g.payments);
  const revenueToday = allPayments
    .filter((p) => {
      const d = p.paidAt || p.createdAt;
      return d >= todayStart;
    })
    .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);

  const revenueThisWeek = allPayments
    .filter((p) => {
      const d = p.paidAt || p.createdAt;
      return d >= weekStart;
    })
    .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);

  const revenueThisMonth = allPayments
    .filter((p) => {
      const d = p.paidAt || p.createdAt;
      return d >= thisMonthStart;
    })
    .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);

  const revenueLastMonth = allPayments
    .filter((p) => {
      const d = p.paidAt || p.createdAt;
      return d >= lastMonthStart && d <= lastMonthEnd;
    })
    .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);

  // ── Monthly revenue trend (last 6 months) ────────────────────
  const monthlyTrend: { month: string; revenue: number; members: number; gyms: number }[] = [];
  for (let i = 5; i >= 0; i--) {
    const mStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const mEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
    const label = mStart.toLocaleDateString("en-IN", {
      month: "short",
      year: "2-digit",
    });

    const rev = allPayments
      .filter((p) => {
        const d = p.paidAt || p.createdAt;
        return d >= mStart && d <= mEnd;
      })
      .reduce((acc, p) => acc + Number(p.totalAmount || 0), 0);

    const memb = allMembers.filter(
      (m: { createdAt: Date }) => m.createdAt >= mStart && m.createdAt <= mEnd
    ).length;

    const gymCount = gyms.filter(
      (g: { createdAt: Date }) => g.createdAt >= mStart && g.createdAt <= mEnd
    ).length;

    monthlyTrend.push({ month: label, revenue: rev, members: memb, gyms: gymCount });
  }

  // ── Per-gym revenue ranking (top 10) ─────────────────────────
  const gymRevenueRanking = [...processedGyms]
    .sort((a, b) => b.totalRevenue - a.totalRevenue)
    .slice(0, 10)
    .map((g) => ({
      name: g.name.length > 18 ? g.name.substring(0, 18) + "…" : g.name,
      revenue: g.totalRevenue,
      gymCode: g.gymCode,
    }));

  // ── Recent activity feed ─────────────────────────────────────
  type ActivityItem = {
    type: "payment" | "gym_registered" | "member_joined";
    label: string;
    detail: string;
    timestamp: Date;
  };

  const activityFeed: ActivityItem[] = [];

  // Recent payments
  for (const g of gyms) {
    for (const p of g.payments) {
      const d = p.paidAt || p.createdAt;
      activityFeed.push({
        type: "payment",
        label: `Payment received at ${g.name}`,
        detail: `₹${Number(p.totalAmount).toLocaleString("en-IN")}`,
        timestamp: d,
      });
    }
  }

  // Gym registrations
  for (const g of gyms) {
    activityFeed.push({
      type: "gym_registered",
      label: `${g.name} registered on XYRO`,
      detail: `Owner: ${g.owner.name}`,
      timestamp: g.createdAt,
    });
  }

  // Member signups
  for (const g of gyms) {
    for (const m of g.members) {
      activityFeed.push({
        type: "member_joined",
        label: `New member joined ${g.name}`,
        detail: "",
        timestamp: m.createdAt,
      });
    }
  }

  activityFeed.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  const recentActivity = activityFeed.slice(0, 25).map((a) => ({
    ...a,
    timestamp: a.timestamp.toISOString(),
  }));

  // ── Assemble analytics payload ───────────────────────────────
  const analytics = {
    totalGyms: gyms.length,
    activeGyms: activeGymsCount,
    totalPlatformMembers: membersCount,
    totalPlatformTrainers: trainersCount,
    totalSaaSMonthlyRevenue: activeSubscriptionStats.revenue,
    totalGymRevenueProcessed: Number(paymentsAgg._sum.totalAmount || 0),
    paidSaaSGyms: activeSubscriptionStats.count,
    totalUsers: totalUsersCount,

    // Growth metrics
    newGymsThisMonth,
    newGymsLastMonth,
    newMembersThisMonth,
    newMembersLastMonth,
    monthlyActiveUsers,

    // Revenue periods
    revenueToday,
    revenueThisWeek,
    revenueThisMonth,
    revenueLastMonth,

    // Avg revenue per gym
    avgRevenuePerGym:
      activeGymsCount > 0
        ? Math.round(
            Number(paymentsAgg._sum.totalAmount || 0) / activeGymsCount
          )
        : 0,

    // Plan distribution
    planDistribution,
    planMrr,

    // MRR risk & expansion snapshot
    expiringRiskMrr: gyms.reduce((sum, g) => {
      const sub = g.subscription;
      if (!sub || sub.status !== "ACTIVE") return sum;
      const daysToEnd = Math.floor((sub.endDate.getTime() - now.getTime()) / 86400000);
      if (daysToEnd >= 0 && daysToEnd <= 7) {
        return sum + (Number(sub.price ?? 0) || planMonthlyPrice[sub.plan] || 0);
      }
      return sum;
    }, 0),
    upgradeOpportunityMrr: (planDistribution.FREE || 0) * planMonthlyPrice.STARTER,

    // Triangular 6-month tenant retention cohorts (M0–M5 based on signup month & recorded activity)
    cohorts: (() => {
      const rows: Array<{ month: string; size: number; retention: Array<number | null> }> = [];
      for (let offset = 5; offset >= 0; offset--) {
        const cStart = new Date(now.getFullYear(), now.getMonth() - offset, 1);
        const cEnd = new Date(now.getFullYear(), now.getMonth() - offset + 1, 0, 23, 59, 59, 999);
        const label = cStart.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
        const cohortGyms = gyms.filter((g) => g.createdAt >= cStart && g.createdAt <= cEnd);
        if (cohortGyms.length === 0) continue;

        const retention: Array<number | null> = [];
        for (let m = 0; m <= 5; m++) {
          if (m > offset) {
            retention.push(null);
            continue;
          }
          if (m === 0) {
            retention.push(100);
            continue;
          }
          const periodStart = new Date(cStart.getFullYear(), cStart.getMonth() + m, 1);
          const periodEnd = new Date(cStart.getFullYear(), cStart.getMonth() + m + 1, 0, 23, 59, 59, 999);
          const retained = cohortGyms.filter((g) => {
            if (g.status !== "ACTIVE") return false;
            const paidInPeriod = g.payments.some((p) => {
              const d = p.paidAt || p.createdAt;
              return d >= periodStart && d <= periodEnd;
            });
            const loggedInSince = g.owner?.lastLoginAt && g.owner.lastLoginAt >= periodStart;
            return paidInPeriod || loggedInSince;
          }).length;
          retention.push(Math.round((retained / cohortGyms.length) * 100));
        }
        rows.push({ month: label, size: cohortGyms.length, retention });
      }
      return rows;
    })(),

    // Monthly trend (last 6 months)
    monthlyTrend,

    // Gym revenue ranking
    gymRevenueRanking,

    // Health summary
    healthyGyms: processedGyms.filter((g: (typeof processedGyms)[number]) => g.healthStatus === "healthy").length,
    atRiskGyms: processedGyms.filter((g: (typeof processedGyms)[number]) => g.healthStatus === "at_risk").length,
    inactiveGyms: processedGyms.filter((g: (typeof processedGyms)[number]) => g.healthStatus === "inactive").length,
  };

  const processedMembers = (membersList || []).map((m) => ({
    id: m.id,
    memberId: m.memberId,
    name: m.user?.name || "Unnamed Member",
    email: m.user?.email || "",
    phone: m.user?.phone || "",
    userStatus: m.user?.status || "ACTIVE",
    isActive: m.isActive,
    gymId: m.gym?.id || "",
    gymName: m.gym?.name || "Unknown Gym",
    gymCode: m.gym?.gymCode || "N/A",
    planName: m.memberships[0]?.plan?.name || "No Active Plan",
    membershipEnd: m.memberships[0]?.endDate || null,
    membershipStatus: m.memberships[0]?.status || "NONE",
    timeSlot: m.timeSlot,
    joinDate: m.joinDate,
    createdAt: m.createdAt,
  }));

  return (
    <SuperAdminClient
      analytics={analytics}
      gyms={processedGyms}
      members={processedMembers}
      recentUsers={recentUsers}
      recentActivity={recentActivity}
      announcements={announcements.map((a: (typeof announcements)[number]) => ({
        ...a,
        gymName: a.gym?.name || null,
      }))}
      supportTickets={supportTickets.map((t) => ({
        id: t.id,
        subject: t.subject,
        description: t.description,
        status: t.status,
        priority: t.priority,
        response: t.response,
        createdAt: t.createdAt.toISOString(),
        gymName: t.gym?.name || "Platform",
        gymCode: t.gym?.gymCode || "N/A",
        authorName: t.user.name,
        authorEmail: t.user.email,
      }))}
      auditLogs={auditLogs.map((l) => ({
        id: l.id,
        action: l.action,
        resource: l.resource,
        resourceId: l.resourceId,
        ipAddress: l.ipAddress,
        createdAt: l.createdAt.toISOString(),
        actorName: l.user.name,
        actorEmail: l.user.email,
        actorRole: l.user.role,
        gymName: l.gym?.name || null,
        gymCode: l.gym?.gymCode || null,
      }))}
    />
  );
}
