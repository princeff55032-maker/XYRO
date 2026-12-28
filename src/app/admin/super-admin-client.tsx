"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  Dumbbell,
  IndianRupee,
  KeyRound,
  LifeBuoy,
  Loader2,
  Megaphone,
  ScrollText,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatCurrency, formatDate, getInitials } from "@/lib/utils";
import {
  createAnnouncementAction,
  deleteGymPermanentAction,
  deleteMemberPermanentAction,
  deleteUserPermanentAction,
  forcePasswordResetAction,
  replySupportTicketAction,
  toggleGymStatusAction,
  toggleUserStatusAction,
  updateGymSubscriptionAction,
} from "./actions";
import {
  AreaTrendChart,
  CohortRetentionHeatmap,
  ColumnTrendChart,
  MrrWaterfallBar,
  PlanDistributionChart,
  RankedRevenueBars,
} from "./admin-charts";
import { TenantInspectorDrawer, type TenantDrawerGym } from "./tenant-drawer";
import { AdminCommandPalette } from "./admin-command-palette";
import type { AccountStatus, GymStatus, SubscriptionPlan } from "@prisma/client";

// ─── Types ─────────────────────────────────────────────────────

type TabKey = "overview" | "revenue" | "gyms" | "members" | "users" | "support" | "audit";

interface Analytics {
  totalGyms: number;
  activeGyms: number;
  totalPlatformMembers: number;
  totalPlatformTrainers: number;
  totalSaaSMonthlyRevenue: number;
  totalGymRevenueProcessed: number;
  paidSaaSGyms: number;
  totalUsers: number;
  newGymsThisMonth: number;
  newGymsLastMonth: number;
  newMembersThisMonth: number;
  newMembersLastMonth: number;
  monthlyActiveUsers: number;
  revenueToday: number;
  revenueThisWeek: number;
  revenueThisMonth: number;
  revenueLastMonth: number;
  avgRevenuePerGym: number;
  planDistribution: Record<string, number>;
  planMrr?: Record<string, number>;
  expiringRiskMrr?: number;
  upgradeOpportunityMrr?: number;
  cohorts?: Array<{ month: string; size: number; retention: Array<number | null> }>;
  monthlyTrend: { month: string; revenue: number; members: number; gyms: number }[];
  gymRevenueRanking: { name: string; revenue: number; gymCode: string }[];
  healthyGyms: number;
  atRiskGyms: number;
  inactiveGyms: number;
}

interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  lastLoginAt: Date | null;
  createdAt: Date;
}

interface ActivityItem {
  type: "payment" | "gym_registered" | "member_joined";
  label: string;
  detail: string;
  timestamp: string;
}

interface AnnouncementData {
  id: string;
  title: string;
  content: string;
  priority: string;
  expiresAt: Date | null;
  createdAt: Date;
  gymName: string | null;
}

interface MemberData {
  id: string;
  memberId: string;
  name: string;
  email: string;
  phone: string;
  userStatus: string;
  isActive: boolean;
  gymId: string;
  gymName: string;
  gymCode: string;
  planName: string;
  membershipEnd: Date | null;
  membershipStatus: string;
  timeSlot: string | null;
  joinDate: Date;
  createdAt: Date;
}

interface SupportTicketData {
  id: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  response: string | null;
  createdAt: string;
  gymName: string;
  gymCode: string;
  authorName: string;
  authorEmail: string;
}

interface AuditLogData {
  id: string;
  action: string;
  resource: string;
  resourceId: string | null;
  ipAddress: string | null;
  createdAt: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  gymName: string | null;
  gymCode: string | null;
}

interface SuperAdminClientProps {
  analytics: Analytics;
  gyms: TenantDrawerGym[];
  members?: MemberData[];
  recentUsers: UserData[];
  recentActivity: ActivityItem[];
  announcements: AnnouncementData[];
  supportTickets?: SupportTicketData[];
  auditLogs?: AuditLogData[];
}

const PLAN_MONTHLY_PRICE: Record<SubscriptionPlan, number> = {
  FREE: 0,
  STARTER: 1499,
  PRO: 3499,
  BUSINESS: 7999,
};

function GrowthBadge({ current, previous }: { current: number; previous: number }) {
  if (previous === 0 && current === 0) return null;
  if (previous === 0) {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 border border-emerald-200">
        NEW
      </span>
    );
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) {
    return <span className="font-mono text-[10px] text-[#5C4D40]">0% MoM</span>;
  }
  return (
    <span
      className={`inline-flex items-center gap-0.5 font-mono text-[10px] font-bold tabular-nums ${
        pct > 0 ? "text-emerald-700" : "text-red-600"
      }`}
    >
      {pct > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
      {pct > 0 ? `+${pct}%` : `${pct}%`}
    </span>
  );
}

function HealthBadge({
  status,
  score,
}: {
  status: "healthy" | "at_risk" | "inactive";
  score: number;
}) {
  const styles =
    status === "healthy"
      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
      : status === "at_risk"
      ? "border-amber-200 bg-amber-50 text-amber-800"
      : "border-red-200 bg-red-50 text-red-700";
  const dot =
    status === "healthy"
      ? "bg-emerald-600"
      : status === "at_risk"
      ? "bg-amber-500"
      : "bg-red-500";
  const label = status === "healthy" ? "Healthy" : status === "at_risk" ? "At Risk" : "Inactive";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${styles}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span>{score}</span>
      <span className="hidden sm:inline font-sans font-semibold">{label}</span>
    </span>
  );
}

export function SuperAdminClient({
  analytics,
  gyms,
  members = [],
  recentUsers,
  recentActivity,
  announcements,
  supportTickets = [],
  auditLogs = [],
}: SuperAdminClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<TabKey>("overview");
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Synced local optimistic lists (React 19 prop-sync pattern)
  const [gymList, setGymList] = useState<TenantDrawerGym[]>(gyms);
  const [memberList, setMemberList] = useState<MemberData[]>(members);
  const [userList, setUserList] = useState<UserData[]>(recentUsers);
  const [ticketList, setTicketList] = useState<SupportTicketData[]>(supportTickets);

  const [prevGyms, setPrevGyms] = useState(gyms);
  if (prevGyms !== gyms) {
    setPrevGyms(gyms);
    setGymList(gyms);
  }
  const [prevMembers, setPrevMembers] = useState(members);
  if (prevMembers !== members) {
    setPrevMembers(members);
    setMemberList(members);
  }
  const [prevUsers, setPrevUsers] = useState(recentUsers);
  if (prevUsers !== recentUsers) {
    setPrevUsers(recentUsers);
    setUserList(recentUsers);
  }
  const [prevTickets, setPrevTickets] = useState(supportTickets);
  if (prevTickets !== supportTickets) {
    setPrevTickets(supportTickets);
    setTicketList(supportTickets);
  }

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [healthFilter, setHealthFilter] = useState<string>("ALL");
  const [userRoleFilter, setUserRoleFilter] = useState<string>("ALL");
  const [userSearch, setUserSearch] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [memberGymFilter, setMemberGymFilter] = useState("ALL");
  const [memberStatusFilter, setMemberStatusFilter] = useState("ALL");
  const [ticketFilter, setTicketFilter] = useState<string>("ALL");
  const [auditSearch, setAuditSearch] = useState("");

  // Drawer & Modals
  const [selectedGymId, setSelectedGymId] = useState<string | null>(null);
  const selectedGym = useMemo(
    () => gymList.find((g) => g.id === selectedGymId) ?? null,
    [gymList, selectedGymId]
  );

  const [gymToDelete, setGymToDelete] = useState<TenantDrawerGym | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [isDeletingGym, setIsDeletingGym] = useState(false);

  const [memberToDelete, setMemberToDelete] = useState<MemberData | null>(null);
  const [isDeletingMember, setIsDeletingMember] = useState(false);

  const [userToDelete, setUserToDelete] = useState<UserData | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  const [modalError, setModalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [ticketReplies, setTicketReplies] = useState<Record<string, string>>({});

  // Announcement composer
  const [showAnnouncementForm, setShowAnnouncementForm] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    content: "",
    priority: "NORMAL",
    expiresInDays: 7,
  });

  const showFeedback = (type: "success" | "error", text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 5000);
  };

  // ── Export Gyms CSV ──────────────────────────────────────────
  const exportGymsCsv = () => {
    const headers = [
      "GymCode",
      "Name",
      "Owner",
      "Email",
      "Status",
      "Health",
      "HealthScore",
      "Plan",
      "Members",
      "Trainers",
      "TotalGMV",
      "ThisMonthGMV",
    ];
    const escapeCsv = (val: unknown) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const rows = gymList.map((g) =>
      [
        g.gymCode,
        g.name,
        g.owner.name,
        g.owner.email,
        g.status,
        g.healthStatus,
        g.healthScore,
        g.subscription?.plan || "FREE",
        g._count.members,
        g._count.trainers,
        g.totalRevenue,
        g.thisMonthRevenue,
      ]
        .map(escapeCsv)
        .join(",")
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `xyro-tenants-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showFeedback("success", `Exported ${gymList.length} tenant records to CSV.`);
  };

  // ── Mutations ────────────────────────────────────────────────
  const handleStatusToggle = (gymId: string, currentStatus: GymStatus) => {
    const nextStatus: GymStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    startTransition(async () => {
      const res = await toggleGymStatusAction(gymId, nextStatus);
      if (res.ok) {
        setGymList((prev) =>
          prev.map((g) => (g.id === gymId ? { ...g, status: nextStatus } : g))
        );
        showFeedback("success", `Workspace status updated to ${nextStatus}.`);
        router.refresh();
      } else {
        showFeedback("error", res.error || "Failed to update gym status.");
      }
    });
  };

  const handlePlanChange = (gymId: string, plan: SubscriptionPlan) => {
    startTransition(async () => {
      const res = await updateGymSubscriptionAction(gymId, plan, "ACTIVE");
      if (res.ok) {
        setGymList((prev) =>
          prev.map((g) =>
            g.id === gymId
              ? {
                  ...g,
                  subscription: {
                    plan,
                    status: "ACTIVE",
                    price: PLAN_MONTHLY_PRICE[plan],
                    endDate: new Date(Date.now() + 30 * 86400000),
                  },
                }
              : g
          )
        );
        showFeedback("success", `Subscription updated to ${plan}.`);
        router.refresh();
      } else {
        showFeedback("error", res.error || "Failed to update subscription.");
      }
    });
  };

  const confirmDeleteGym = () => {
    if (!gymToDelete) return;
    if (deleteConfirmText.trim() !== gymToDelete.gymCode) return;
    const target = gymToDelete;
    setIsDeletingGym(true);
    setModalError(null);
    startTransition(async () => {
      const res = await deleteGymPermanentAction(target.id);
      setIsDeletingGym(false);
      if (res.ok) {
        setGymList((prev) => prev.filter((g) => g.id !== target.id));
        setMemberList((prev) => prev.filter((m) => m.gymId !== target.id));
        if (selectedGymId === target.id) setSelectedGymId(null);
        showFeedback("success", `Gym "${target.name}" (${target.gymCode}) permanently deleted.`);
        setGymToDelete(null);
        setDeleteConfirmText("");
        router.refresh();
      } else {
        setModalError(res.error || "Failed to delete gym.");
        showFeedback("error", res.error || "Failed to delete gym.");
      }
    });
  };

  const confirmDeleteMember = () => {
    if (!memberToDelete) return;
    const target = memberToDelete;
    setIsDeletingMember(true);
    setModalError(null);
    startTransition(async () => {
      const res = await deleteMemberPermanentAction(target.id);
      setIsDeletingMember(false);
      if (res.ok) {
        setMemberList((prev) => prev.filter((m) => m.id !== target.id));
        showFeedback("success", `Member "${target.name}" permanently deleted.`);
        setMemberToDelete(null);
        router.refresh();
      } else {
        setModalError(res.error || "Failed to delete member.");
      }
    });
  };

  const confirmDeleteUser = () => {
    if (!userToDelete) return;
    const target = userToDelete;
    setIsDeletingUser(true);
    setModalError(null);
    startTransition(async () => {
      const res = await deleteUserPermanentAction(target.id);
      setIsDeletingUser(false);
      if (res.ok) {
        setUserList((prev) => prev.filter((u) => u.id !== target.id));
        showFeedback("success", `User "${target.email}" deleted.`);
        setUserToDelete(null);
        router.refresh();
      } else {
        setModalError(res.error || "Failed to delete user.");
      }
    });
  };

  const handleUserStatusToggle = (userId: string, currentStatus: string) => {
    const nextStatus: AccountStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    startTransition(async () => {
      const res = await toggleUserStatusAction(userId, nextStatus);
      if (res.ok) {
        setUserList((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u))
        );
        showFeedback("success", `User status updated to ${nextStatus}.`);
        router.refresh();
      } else {
        showFeedback("error", res.error || "Failed to update user.");
      }
    });
  };

  const handleForcePasswordReset = (userId: string, userName: string) => {
    if (!window.confirm(`Revoke sessions and email a password reset link to "${userName}"?`)) {
      return;
    }
    startTransition(async () => {
      const res = await forcePasswordResetAction(userId);
      if (res.ok) {
        const d = res.data as { message?: string } | undefined;
        showFeedback("success", d?.message || "Reset link emailed and sessions revoked.");
        router.refresh();
      } else {
        showFeedback("error", res.error || "Failed to send reset link.");
      }
    });
  };

  const handleCreateAnnouncement = () => {
    startTransition(async () => {
      const res = await createAnnouncementAction(announcementForm);
      if (res.ok) {
        showFeedback("success", "Announcement broadcast to all active gyms.");
        setAnnouncementForm({ title: "", content: "", priority: "NORMAL", expiresInDays: 7 });
        setShowAnnouncementForm(false);
        router.refresh();
      } else {
        showFeedback("error", res.error || "Failed to create announcement.");
      }
    });
  };

  // ── Derived Metrics & Filters ────────────────────────────────
  const openTickets = useMemo(
    () => ticketList.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS"),
    [ticketList]
  );
  const pendingGyms = useMemo(
    () => gymList.filter((g) => g.status === "PENDING_APPROVAL"),
    [gymList]
  );
  const attentionGyms = useMemo(
    () =>
      [...gymList]
        .filter((g) => g.healthStatus !== "healthy" || g.status !== "ACTIVE")
        .sort((a, b) => a.healthScore - b.healthScore)
        .slice(0, 6),
    [gymList]
  );
  const totalAlerts = openTickets.length + pendingGyms.length + analytics.atRiskGyms + analytics.inactiveGyms;
  const computedArr = analytics.totalSaaSMonthlyRevenue * 12;
  const stickinessPct =
    analytics.totalUsers > 0
      ? Math.round((analytics.monthlyActiveUsers / analytics.totalUsers) * 100)
      : 0;

  const filteredGyms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return gymList.filter((g) => {
      const matchesSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.gymCode.toLowerCase().includes(q) ||
        g.owner.email.toLowerCase().includes(q) ||
        g.owner.name.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "ALL" || g.status === statusFilter;
      const matchesHealth = healthFilter === "ALL" || g.healthStatus === healthFilter;
      return matchesSearch && matchesStatus && matchesHealth;
    });
  }, [gymList, searchQuery, statusFilter, healthFilter]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return memberList.filter((m) => {
      const matchesSearch =
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.memberId.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.gymName.toLowerCase().includes(q) ||
        m.gymCode.toLowerCase().includes(q);
      const matchesGym = memberGymFilter === "ALL" || m.gymId === memberGymFilter;
      const matchesStatus =
        memberStatusFilter === "ALL"
          ? true
          : memberStatusFilter === "ACTIVE"
          ? m.isActive
          : !m.isActive;
      return matchesSearch && matchesGym && matchesStatus;
    });
  }, [memberList, memberSearch, memberGymFilter, memberStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return userList.filter((u) => {
      const matchesSearch =
        !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
      const matchesRole = userRoleFilter === "ALL" || u.role === userRoleFilter;
      return matchesSearch && matchesRole;
    });
  }, [userList, userSearch, userRoleFilter]);

  const filteredTickets = useMemo(() => {
    if (ticketFilter === "ALL") return ticketList;
    if (ticketFilter === "OPEN") {
      return ticketList.filter((t) => t.status === "OPEN" || t.status === "IN_PROGRESS");
    }
    return ticketList.filter((t) => t.status === ticketFilter);
  }, [ticketList, ticketFilter]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.resource.toLowerCase().includes(q) ||
        l.actorName.toLowerCase().includes(q) ||
        l.actorEmail.toLowerCase().includes(q) ||
        (l.gymName && l.gymName.toLowerCase().includes(q)) ||
        (l.gymCode && l.gymCode.toLowerCase().includes(q))
    );
  }, [auditLogs, auditSearch]);

  const uniqueGyms = useMemo(
    () => gymList.map((g) => [g.id, `${g.name} (${g.gymCode})`] as const),
    [gymList]
  );

  const planSegments = useMemo(() => {
    const mrr = analytics.planMrr || {
      FREE: 0,
      STARTER: (analytics.planDistribution.STARTER || 0) * 1499,
      PRO: (analytics.planDistribution.PRO || 0) * 3499,
      BUSINESS: (analytics.planDistribution.BUSINESS || 0) * 7999,
    };
    return [
      { label: "Free", count: analytics.planDistribution.FREE || 0, mrr: 0, color: "#D4C3A9" },
      { label: "Starter", count: analytics.planDistribution.STARTER || 0, mrr: mrr.STARTER || 0, color: "#A07850" },
      { label: "Pro", count: analytics.planDistribution.PRO || 0, mrr: mrr.PRO || 0, color: "#8B5E34" },
      { label: "Business", count: analytics.planDistribution.BUSINESS || 0, mrr: mrr.BUSINESS || 0, color: "#33281E" },
    ];
  }, [analytics.planDistribution, analytics.planMrr]);

  const tabs: Array<{ key: TabKey; label: string; badge?: number; alert?: boolean; icon: typeof Activity }> = [
    { key: "overview", label: "Command Center", icon: Activity },
    { key: "revenue", label: "Revenue", icon: BarChart3 },
    { key: "gyms", label: "Tenants", badge: gymList.length, icon: Building2 },
    { key: "members", label: "Members", badge: memberList.length, icon: Dumbbell },
    { key: "users", label: "Users & Security", badge: userList.length, icon: Users },
    { key: "support", label: "Support", badge: openTickets.length, alert: openTickets.length > 0, icon: LifeBuoy },
    { key: "audit", label: "Audit Log", badge: auditLogs.length, icon: ScrollText },
  ];

  return (
    <div className="space-y-6">
      {/* ─── Espresso Executive Command Header ──────────────────── */}
      <header className="overflow-hidden rounded-2xl border border-[#33281E] bg-[#231B14] text-white">
        <div className="flex flex-col justify-between gap-5 p-6 lg:flex-row lg:items-center lg:p-7">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#8B5E34]/60 bg-[#33281E] px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#E5D9C5] uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Control Plane
              </span>
              <span className="font-mono text-[11px] text-[#E5D9C5]/75">
                Multi-Tenant Operations
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white md:text-3xl">
              XYRO Platform Operations
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-[#E5D9C5]/80">
              Monitor SaaS recurring revenue, tenant health scores, security events, and support escalations across every workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-2.5 rounded-xl border border-[#5C4D40] bg-[#33281E] px-3.5 text-xs text-[#E5D9C5] transition hover:border-[#A07850] hover:text-white cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 text-[#D4A373]" />
              <span>Search tenants…</span>
              <kbd className="rounded bg-[#231B14] px-1.5 py-0.5 font-mono text-[10px] text-[#E5D9C5]/80">
                Ctrl+K
              </kbd>
            </button>
            <button
              type="button"
              onClick={exportGymsCsv}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#5C4D40] bg-[#33281E] px-3.5 text-xs font-semibold text-white transition hover:border-[#A07850] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("overview");
                setShowAnnouncementForm(true);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#8B5E34] px-4 text-xs font-semibold text-white transition hover:bg-[#A07850] cursor-pointer"
            >
              <Megaphone className="h-3.5 w-3.5" />
              Broadcast
            </button>
          </div>
        </div>

        {/* Executive Strip Metrics */}
        <div className="grid grid-cols-2 divide-x divide-y divide-[#33281E] border-t border-[#33281E] bg-[#1B140F] sm:grid-cols-4 sm:divide-y-0">
          {[
            {
              label: "SaaS MRR",
              value: formatCurrency(analytics.totalSaaSMonthlyRevenue),
              sub: `ARR ${formatCurrency(computedArr)} · ${analytics.paidSaaSGyms} paid`,
            },
            {
              label: "Active Workspaces",
              value: `${analytics.activeGyms} / ${analytics.totalGyms}`,
              sub: `+${analytics.newGymsThisMonth} new this month`,
            },
            {
              label: "Platform GMV (MTD)",
              value: formatCurrency(analytics.revenueThisMonth),
              sub: `Today ${formatCurrency(analytics.revenueToday)}`,
            },
            {
              label: "Open Attention Items",
              value: String(totalAlerts),
              sub: `${openTickets.length} tickets · ${analytics.atRiskGyms + analytics.inactiveGyms} flagged`,
              highlight: totalAlerts > 0,
            },
          ].map((item) => (
            <div key={item.label} className="px-5 py-4">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#E5D9C5]/65">
                {item.label}
              </p>
              <p
                className={`mt-1 font-display text-xl font-bold tabular-nums ${
                  item.highlight ? "text-amber-300" : "text-white"
                }`}
              >
                {item.value}
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-[#E5D9C5]/65 tabular-nums">
                {item.sub}
              </p>
            </div>
          ))}
        </div>
      </header>

      {/* ─── Toast / Status Feedback ────────────────────────────── */}
      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-900"
          }`}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            {feedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="ml-3 shrink-0 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ─── Segmented Navigation Rail ──────────────────────────── */}
      <nav
        aria-label="Control Plane sections"
        className="flex items-center gap-1.5 overflow-x-auto border-b border-[#E5D9C5] pb-3"
      >
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[#33281E] text-white"
                  : "text-[#5C4D40] hover:bg-[#F3EFEA] hover:text-[#33281E]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
              {typeof t.badge === "number" && (
                <span
                  className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    t.alert
                      ? "bg-amber-500 text-white"
                      : active
                      ? "bg-[#5C4D40] text-[#E5D9C5]"
                      : "bg-[#F3EFEA] text-[#5C4D40]"
                  }`}
                >
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ══════════════════════════════════════════════════════════
          TAB 1: COMMAND CENTER OVERVIEW
         ══════════════════════════════════════════════════════════ */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* 4 High-Signal KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                <span>Total GMV Processed</span>
                <IndianRupee className="h-4 w-4 text-[#8B5E34]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">
                {formatCurrency(analytics.totalGymRevenueProcessed)}
              </p>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5C4D40]">
                <span>Avg / gym: {formatCurrency(analytics.avgRevenuePerGym)}</span>
                <GrowthBadge current={analytics.revenueThisMonth} previous={analytics.revenueLastMonth} />
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                <span>Platform Members</span>
                <Users className="h-4 w-4 text-[#8B5E34]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">
                {analytics.totalPlatformMembers.toLocaleString("en-IN")}
              </p>
              <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#5C4D40]">
                <span>+{analytics.newMembersThisMonth} this mo · {analytics.totalPlatformTrainers} coaches</span>
                <GrowthBadge current={analytics.newMembersThisMonth} previous={analytics.newMembersLastMonth} />
              </div>
            </div>

            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                <span>Monthly Active Users</span>
                <Activity className="h-4 w-4 text-[#8B5E34]" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">
                {analytics.monthlyActiveUsers.toLocaleString("en-IN")}
              </p>
              <p className="mt-1.5 text-[11px] text-[#5C4D40] tabular-nums">
                {stickinessPct}% of {analytics.totalUsers.toLocaleString("en-IN")} total accounts
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
              <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
                <span>Tenant Health Split</span>
                <ShieldCheck className="h-4 w-4 text-emerald-700" />
              </div>
              <p className="mt-2 font-display text-2xl font-bold text-[#33281E] tabular-nums">
                {analytics.healthyGyms} Healthy
              </p>
              <p className="mt-1.5 text-[11px] text-[#5C4D40] tabular-nums">
                {analytics.atRiskGyms} at risk · {analytics.inactiveGyms} inactive
              </p>
            </div>
          </div>

          {/* Needs Attention Triage Queue + Live Activity Stream */}
          <div className="grid gap-5 lg:grid-cols-5">
            <section className="rounded-2xl border border-[#E5D9C5] bg-white p-5 lg:col-span-3">
              <div className="mb-4 flex items-center justify-between border-b border-[#E5D9C5] pb-3">
                <div>
                  <h2 className="font-display text-base font-bold text-[#33281E]">
                    Needs Attention
                  </h2>
                  <p className="text-[11px] text-[#5C4D40]">
                    Flagged tenants and open support escalations sorted by urgency.
                  </p>
                </div>
                <Badge
                  variant={totalAlerts > 0 ? "warning" : "success"}
                  className="font-mono text-[10px] tabular-nums"
                >
                  {totalAlerts} Open
                </Badge>
              </div>

              {attentionGyms.length === 0 && openTickets.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <CheckCircle2 className="h-6 w-6 text-emerald-700" />
                  <p className="text-sm font-bold text-[#33281E]">All workspaces healthy</p>
                  <p className="text-xs text-[#5C4D40]">
                    No pending approvals, churn-risk gyms, or open tickets.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {openTickets.slice(0, 3).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab("support")}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-left text-xs transition hover:border-amber-400 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#33281E]">{t.subject}</p>
                        <p className="truncate text-[11px] text-[#5C4D40]">
                          Ticket · {t.gymName} ({t.gymCode}) · {t.priority}
                        </p>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-amber-800" />
                    </button>
                  ))}

                  {attentionGyms.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGymId(g.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-4 py-3 text-left text-xs transition hover:border-[#8B5E34] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-[#33281E]">{g.name}</p>
                        <p className="truncate font-mono text-[10px] text-[#5C4D40]">
                          {g.gymCode} · {g.status} · Owner last seen{" "}
                          {g.daysSinceOwnerLogin < 999 ? `${g.daysSinceOwnerLogin}d ago` : "never"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <HealthBadge status={g.healthStatus} score={g.healthScore} />
                        <ArrowUpRight className="h-3.5 w-3.5 text-[#8B5E34]" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Activity Velocity Stream */}
            <section className="rounded-2xl border border-[#E5D9C5] bg-white p-5 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between border-b border-[#E5D9C5] pb-3">
                <h2 className="flex items-center gap-1.5 font-display text-base font-bold text-[#33281E]">
                  <Zap className="h-4 w-4 text-[#8B5E34]" />
                  Live Velocity
                </h2>
                <span className="font-mono text-[10px] text-[#5C4D40]">Latest 12</span>
              </div>

              <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
                {recentActivity.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#5C4D40]">No recent events yet.</p>
                ) : (
                  recentActivity.slice(0, 12).map((a, i) => (
                    <div
                      key={`${a.timestamp}-${i}`}
                      className="flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-[#F9F8F6]"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                          a.type === "payment"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : a.type === "gym_registered"
                            ? "bg-amber-50 text-[#8B5E34] border border-amber-200"
                            : "bg-[#F3EFEA] text-[#33281E]"
                        }`}
                      >
                        {a.type === "payment" ? (
                          <IndianRupee className="h-3.5 w-3.5" />
                        ) : a.type === "gym_registered" ? (
                          <Building2 className="h-3.5 w-3.5" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-[#33281E]">{a.label}</p>
                        {a.detail && (
                          <p className="text-[10px] font-semibold text-emerald-700 tabular-nums">
                            {a.detail}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 font-mono text-[10px] text-[#5C4D40]">
                        {new Date(a.timestamp).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Broadcast Announcements */}
          <section className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#33281E]">
                <Megaphone className="h-4 w-4 text-[#8B5E34]" />
                Platform Announcements
              </h2>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setShowAnnouncementForm((v) => !v)}
                className="h-8 rounded-xl border-[#E5D9C5] text-xs"
              >
                {showAnnouncementForm ? "Close Composer" : "New Broadcast"}
              </Button>
            </div>

            {showAnnouncementForm && (
              <div className="mb-4 space-y-3 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-4">
                <input
                  type="text"
                  placeholder="Announcement title"
                  value={announcementForm.title}
                  onChange={(e) => setAnnouncementForm((f) => ({ ...f, title: e.target.value }))}
                  className="h-10 w-full rounded-xl border border-[#E5D9C5] bg-white px-3.5 text-xs text-[#33281E] outline-none focus:border-[#8B5E34]"
                />
                <textarea
                  rows={3}
                  placeholder="Write message visible to active gym workspaces..."
                  value={announcementForm.content}
                  onChange={(e) => setAnnouncementForm((f) => ({ ...f, content: e.target.value }))}
                  className="w-full resize-none rounded-xl border border-[#E5D9C5] bg-white p-3.5 text-xs text-[#33281E] outline-none focus:border-[#8B5E34]"
                />
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    value={announcementForm.priority}
                    onChange={(e) => setAnnouncementForm((f) => ({ ...f, priority: e.target.value }))}
                    className="h-9 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E]"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                  <select
                    value={announcementForm.expiresInDays}
                    onChange={(e) =>
                      setAnnouncementForm((f) => ({
                        ...f,
                        expiresInDays: Number.parseInt(e.target.value, 10) || 7,
                      }))
                    }
                    className="h-9 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E]"
                  >
                    <option value={3}>Expires in 3 days</option>
                    <option value={7}>Expires in 7 days</option>
                    <option value={14}>Expires in 14 days</option>
                    <option value={30}>Expires in 30 days</option>
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    disabled={isPending || !announcementForm.title.trim()}
                    onClick={handleCreateAnnouncement}
                    className="btn-primary h-9 rounded-xl text-xs font-semibold text-white"
                  >
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                    Send to All Gyms
                  </Button>
                </div>
              </div>
            )}

            {announcements.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#5C4D40]">No active announcements.</p>
            ) : (
              <div className="grid gap-2.5 md:grid-cols-2">
                {announcements.slice(0, 4).map((a) => (
                  <div
                    key={a.id}
                    className={`rounded-xl border p-3.5 ${
                      a.priority === "URGENT"
                        ? "border-red-200 bg-red-50/60"
                        : a.priority === "HIGH"
                        ? "border-amber-200 bg-amber-50/60"
                        : "border-[#E5D9C5] bg-[#F9F8F6]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-[#33281E]">{a.title}</p>
                      <Badge
                        variant={
                          a.priority === "URGENT"
                            ? "destructive"
                            : a.priority === "HIGH"
                            ? "warning"
                            : "secondary"
                        }
                        className="font-mono text-[9px]"
                      >
                        {a.priority}
                      </Badge>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[#5C4D40]">{a.content}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 2: REVENUE & ANALYTICS
         ══════════════════════════════════════════════════════════ */}
      {activeTab === "revenue" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: "Today's GMV", value: formatCurrency(analytics.revenueToday), tone: "text-emerald-800" },
              { label: "This Week GMV", value: formatCurrency(analytics.revenueThisWeek), tone: "text-[#8B5E34]" },
              { label: "This Month GMV", value: formatCurrency(analytics.revenueThisMonth), tone: "text-[#33281E]", growth: true },
              { label: "SaaS MRR / ARR", value: formatCurrency(analytics.totalSaaSMonthlyRevenue), tone: "text-[#8B5E34]", sub: `ARR ${formatCurrency(computedArr)}` },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                    {card.label}
                  </span>
                  {card.growth && (
                    <GrowthBadge current={analytics.revenueThisMonth} previous={analytics.revenueLastMonth} />
                  )}
                </div>
                <p className={`mt-2 font-display text-2xl font-bold tabular-nums ${card.tone}`}>
                  {card.value}
                </p>
                {card.sub && <p className="mt-1 font-mono text-[11px] text-[#5C4D40]">{card.sub}</p>}
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6">
              <h3 className="mb-3 font-display text-base font-bold text-[#33281E]">
                Platform GMV Trend (6 Months)
              </h3>
              <AreaTrendChart
                isCurrency
                color="#8B5E34"
                data={analytics.monthlyTrend.map((m) => ({ label: m.month, value: m.revenue }))}
              />
            </div>

            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6">
              <h3 className="mb-3 font-display text-base font-bold text-[#33281E]">
                New Members Acquired (6 Months)
              </h3>
              <ColumnTrendChart
                color="#A07850"
                data={analytics.monthlyTrend.map((m) => ({ label: m.month, value: m.members }))}
              />
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-[#33281E]">
                  Top Workspaces by GMV
                </h3>
                <span className="text-[11px] text-[#5C4D40]">Click to inspect</span>
              </div>
              <RankedRevenueBars
                rows={analytics.gymRevenueRanking}
                onSelectGymCode={(code) => {
                  const found = gymList.find((g) => g.gymCode === code);
                  if (found) setSelectedGymId(found.id);
                }}
              />
            </div>

            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6">
              <h3 className="mb-4 font-display text-base font-bold text-[#33281E]">
                Plan Mix &amp; MRR Share
              </h3>
              <PlanDistributionChart segments={planSegments} />
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-5">
            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6 lg:col-span-3">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-bold text-[#33281E]">
                    Tenant Retention Cohorts (M0–M5)
                  </h3>
                  <p className="text-[11px] text-[#5C4D40]">
                    Percentage of workspaces active or transacting each month after signup.
                  </p>
                </div>
              </div>
              <CohortRetentionHeatmap cohorts={analytics.cohorts || []} />
            </div>

            <div className="rounded-2xl border border-[#E5D9C5] bg-white p-6 lg:col-span-2">
              <div className="mb-4">
                <h3 className="font-display text-base font-bold text-[#33281E]">
                  MRR Risk &amp; Expansion
                </h3>
                <p className="text-[11px] text-[#5C4D40]">
                  Recurring revenue, renewals due within 7 days, and upgrade headroom.
                </p>
              </div>
              <MrrWaterfallBar
                activeMrr={analytics.totalSaaSMonthlyRevenue}
                expiringRiskMrr={analytics.expiringRiskMrr || 0}
                upgradeOpportunityMrr={analytics.upgradeOpportunityMrr || 0}
              />
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 3: TENANTS (GYMS)
         ══════════════════════════════════════════════════════════ */}
      {activeTab === "gyms" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "ALL", label: `All (${gymList.length})` },
                { key: "healthy", label: `Healthy (${analytics.healthyGyms})` },
                { key: "at_risk", label: `At Risk (${analytics.atRiskGyms})` },
                { key: "inactive", label: `Inactive (${analytics.inactiveGyms})` },
              ].map((pill) => (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setHealthFilter(pill.key)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    healthFilter === pill.key
                      ? "bg-[#33281E] text-white"
                      : "border border-[#E5D9C5] bg-white text-[#5C4D40] hover:border-[#8B5E34]"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5C4D40]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search gym, code, owner…"
                  className="h-9.5 w-56 rounded-xl border border-[#E5D9C5] bg-white pl-9 pr-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34]"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E]"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PENDING_APPROVAL">Pending Approval</option>
                <option value="SUSPENDED">Suspended</option>
              </select>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
            {/* Mobile Stacked Cards */}
            <div className="divide-y divide-[#E5D9C5] md:hidden">
              {filteredGyms.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#5C4D40]">No matching gyms.</p>
              ) : (
                filteredGyms.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGymId(g.id)}
                    className="w-full space-y-2.5 p-4 text-left hover:bg-[#FAF9F7] cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#33281E]">{g.name}</p>
                        <p className="font-mono text-[11px] font-semibold text-[#8B5E34]">
                          {g.gymCode} · {g.subscription?.plan || "FREE"}
                        </p>
                      </div>
                      <HealthBadge status={g.healthStatus} score={g.healthScore} />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#5C4D40] tabular-nums">
                      <span>{g._count.members} members · {g.status}</span>
                      <span className="font-mono font-bold text-emerald-800">
                        {formatCurrency(g.totalRevenue)}
                      </span>
                    </div>
                  </button>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-[#F9F8F6]">
                  <tr className="border-b border-[#E5D9C5] text-left font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                    <th className="px-4 py-3.5">Health</th>
                    <th className="px-3 py-3.5">Workspace</th>
                    <th className="px-3 py-3.5">Owner</th>
                    <th className="px-3 py-3.5 text-center">Members</th>
                    <th className="px-3 py-3.5">GMV</th>
                    <th className="px-3 py-3.5">Plan</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D9C5]">
                  {filteredGyms.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-xs text-[#5C4D40]">
                        No workspaces match the current filters.
                      </td>
                    </tr>
                  ) : (
                    filteredGyms.map((g) => (
                      <tr
                        key={g.id}
                        onClick={() => setSelectedGymId(g.id)}
                        className="cursor-pointer transition hover:bg-[#FAF9F7]"
                      >
                        <td className="px-4 py-3.5">
                          <HealthBadge status={g.healthStatus} score={g.healthScore} />
                        </td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#8B5E34] font-display text-[11px] font-bold text-white">
                              {getInitials(g.name)}
                            </div>
                            <div>
                              <p className="font-bold text-[#33281E]">{g.name}</p>
                              <p className="font-mono text-[10px] font-semibold text-[#8B5E34]">
                                {g.gymCode}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3.5">
                          <p className="font-semibold text-[#33281E]">{g.owner.name}</p>
                          <p className="text-[11px] text-[#5C4D40]">{g.owner.email}</p>
                        </td>
                        <td className="px-3 py-3.5 text-center font-mono tabular-nums">
                          <span className="font-bold text-[#33281E]">{g._count.members}</span>
                          {g.newMembersThisMonth > 0 && (
                            <span className="ml-1 text-[10px] font-bold text-emerald-700">
                              +{g.newMembersThisMonth}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3.5 font-mono tabular-nums">
                          <p className="font-bold text-emerald-800">{formatCurrency(g.totalRevenue)}</p>
                          <p className="text-[10px] text-[#5C4D40]">
                            MTD {formatCurrency(g.thisMonthRevenue)}
                          </p>
                        </td>
                        <td className="px-3 py-3.5">
                          <Badge variant="outline" className="font-mono text-[10px] text-[#8B5E34]">
                            {g.subscription?.plan || "FREE"}
                          </Badge>
                        </td>
                        <td className="px-3 py-3.5">
                          <Badge
                            variant={
                              g.status === "ACTIVE"
                                ? "success"
                                : g.status === "PENDING_APPROVAL"
                                ? "warning"
                                : "destructive"
                            }
                            className="font-mono text-[10px]"
                          >
                            {g.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#8B5E34]">
                            Open <ArrowUpRight className="h-3.5 w-3.5" />
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 4: GLOBAL MEMBERS
         ══════════════════════════════════════════════════════════ */}
      {activeTab === "members" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5C4D40]" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search member ID, name, phone, or gym…"
                className="h-9.5 w-full rounded-xl border border-[#E5D9C5] bg-white pl-9 pr-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34]"
              />
            </div>
            <select
              value={memberGymFilter}
              onChange={(e) => setMemberGymFilter(e.target.value)}
              className="h-9.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E]"
            >
              <option value="ALL">All Gyms</option>
              {uniqueGyms.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={memberStatusFilter}
              onChange={(e) => setMemberStatusFilter(e.target.value)}
              className="h-9.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E]"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
            <span className="font-mono text-[11px] text-[#5C4D40] tabular-nums">
              {filteredMembers.length} / {memberList.length}
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
            <div className="divide-y divide-[#E5D9C5] md:hidden">
              {filteredMembers.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#33281E]">{m.name}</p>
                    <p className="font-mono text-[10px] text-[#8B5E34]">
                      {m.memberId} · {m.gymCode}
                    </p>
                    <p className="text-[11px] text-[#5C4D40]">{m.planName}</p>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      setModalError(null);
                      setMemberToDelete(m);
                    }}
                    aria-label={`Delete member ${m.name}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-[#F9F8F6]">
                  <tr className="border-b border-[#E5D9C5] text-left font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                    <th className="px-4 py-3.5">Member</th>
                    <th className="px-3 py-3.5">Workspace</th>
                    <th className="px-3 py-3.5">Contact</th>
                    <th className="px-3 py-3.5">Plan</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-3 py-3.5">Joined</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D9C5]">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-[#5C4D40]">
                        No matching members.
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((m) => (
                      <tr key={m.id} className="hover:bg-[#FAF9F7]">
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#33281E]">{m.name}</p>
                          <p className="font-mono text-[10px] text-[#8B5E34]">{m.memberId}</p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[#33281E]">{m.gymName}</p>
                          <p className="font-mono text-[10px] text-[#5C4D40]">{m.gymCode}</p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-mono text-[#33281E]">{m.phone || "—"}</p>
                          <p className="truncate text-[10px] text-[#5C4D40] max-w-[180px]">{m.email}</p>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-semibold text-[#33281E]">{m.planName}</p>
                          <p className="text-[10px] text-[#5C4D40]">
                            {m.membershipEnd ? `Ends ${formatDate(m.membershipEnd)}` : "No active cycle"}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <Badge variant={m.isActive ? "success" : "secondary"} className="text-[10px]">
                            {m.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 font-mono text-[#5C4D40] tabular-nums">
                          {formatDate(m.joinDate)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => {
                              setModalError(null);
                              setMemberToDelete(m);
                            }}
                            aria-label={`Delete member ${m.name}`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 5: USERS & SECURITY
         ══════════════════════════════════════════════════════════ */}
      {activeTab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5C4D40]" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name or email…"
                className="h-9.5 w-full rounded-xl border border-[#E5D9C5] bg-white pl-9 pr-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34]"
              />
            </div>
            <select
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="h-9.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E]"
            >
              <option value="ALL">All Roles</option>
              <option value="SUPER_ADMIN">Super Admin</option>
              <option value="GYM_OWNER">Gym Owners</option>
              <option value="TRAINER">Trainers</option>
              <option value="CUSTOMER">Members</option>
              <option value="RECEPTIONIST">Receptionist</option>
            </select>
            <span className="font-mono text-[11px] text-[#5C4D40] tabular-nums">
              {filteredUsers.length} / {userList.length}
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
            <div className="divide-y divide-[#E5D9C5] md:hidden">
              {filteredUsers.map((u) => (
                <div key={u.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-[#33281E]">{u.name}</p>
                      <p className="truncate text-xs text-[#5C4D40]">{u.email}</p>
                    </div>
                    <Badge variant={u.status === "ACTIVE" ? "success" : "destructive"} className="text-[10px]">
                      {u.status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="outline" className="font-mono text-[10px]">{u.role}</Badge>
                    {u.role !== "SUPER_ADMIN" && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant={u.status === "ACTIVE" ? "destructive" : "secondary"}
                          disabled={isPending}
                          onClick={() => handleUserStatusToggle(u.id, u.status)}
                          className="h-8 text-[11px]"
                        >
                          {u.status === "ACTIVE" ? "Suspend" : "Activate"}
                        </Button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleForcePasswordReset(u.id, u.name)}
                          aria-label={`Force password reset for ${u.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34] cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-[#F9F8F6]">
                  <tr className="border-b border-[#E5D9C5] text-left font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                    <th className="px-4 py-3.5">User</th>
                    <th className="px-3 py-3.5">Email</th>
                    <th className="px-3 py-3.5">Role</th>
                    <th className="px-3 py-3.5">Status</th>
                    <th className="px-3 py-3.5">Last Login</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D9C5]">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-[#FAF9F7]">
                      <td className="px-4 py-3 font-semibold text-[#33281E]">{u.name}</td>
                      <td className="px-3 py-3 text-[#5C4D40]">{u.email}</td>
                      <td className="px-3 py-3">
                        <Badge
                          variant={
                            u.role === "SUPER_ADMIN"
                              ? "warning"
                              : u.role === "GYM_OWNER"
                              ? "default"
                              : u.role === "TRAINER"
                              ? "info"
                              : "secondary"
                          }
                          className="font-mono text-[10px]"
                        >
                          {u.role}
                        </Badge>
                      </td>
                      <td className="px-3 py-3">
                        <Badge
                          variant={
                            u.status === "ACTIVE"
                              ? "success"
                              : u.status === "SUSPENDED"
                              ? "destructive"
                              : "secondary"
                          }
                          className="font-mono text-[10px]"
                        >
                          {u.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-3 font-mono text-[#5C4D40] tabular-nums">
                        {u.lastLoginAt ? formatDate(u.lastLoginAt) : "Never"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {u.role === "SUPER_ADMIN" ? (
                          <span className="font-mono text-[10px] font-semibold text-[#8B5E34]">
                            Protected
                          </span>
                        ) : (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant={u.status === "ACTIVE" ? "destructive" : "secondary"}
                              disabled={isPending}
                              onClick={() => handleUserStatusToggle(u.id, u.status)}
                              className="h-7 rounded-lg text-[10px]"
                            >
                              {u.status === "ACTIVE" ? "Suspend" : "Activate"}
                            </Button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleForcePasswordReset(u.id, u.name)}
                              aria-label={`Force password reset for ${u.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34] hover:bg-[#F3EFEA] cursor-pointer"
                            >
                              <KeyRound className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => {
                                setModalError(null);
                                setUserToDelete(u);
                              }}
                              aria-label={`Delete user ${u.name}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 6: SUPPORT QUEUE
         ══════════════════════════════════════════════════════════ */}
      {activeTab === "support" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {["ALL", "OPEN", "RESOLVED", "CLOSED"].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setTicketFilter(st)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  ticketFilter === st
                    ? "bg-[#33281E] text-white"
                    : "border border-[#E5D9C5] bg-white text-[#5C4D40] hover:border-[#8B5E34]"
                }`}
              >
                {st === "OPEN" ? `Active (${openTickets.length})` : st}
              </button>
            ))}
          </div>

          {filteredTickets.length === 0 ? (
            <div className="rounded-2xl border border-[#E5D9C5] bg-white py-16 text-center text-xs text-[#5C4D40]">
              No tickets in this queue.
            </div>
          ) : (
            filteredTickets.map((ticket) => (
              <div key={ticket.id} className="space-y-3 rounded-2xl border border-[#E5D9C5] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#33281E]">
                      {ticket.subject}
                    </h3>
                    <p className="text-[11px] text-[#5C4D40]">
                      {ticket.gymName} ({ticket.gymCode}) · {ticket.authorName} · {formatDate(ticket.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {ticket.priority}
                    </Badge>
                    <Badge
                      variant={
                        ticket.status === "RESOLVED" || ticket.status === "CLOSED"
                          ? "success"
                          : ticket.status === "IN_PROGRESS"
                          ? "warning"
                          : "secondary"
                      }
                      className="font-mono text-[10px]"
                    >
                      {ticket.status}
                    </Badge>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#33281E]">{ticket.description}</p>
                <div className="space-y-2 border-t border-[#E5D9C5] pt-3">
                  <textarea
                    rows={2}
                    placeholder="Write support response…"
                    value={ticketReplies[ticket.id] ?? ticket.response ?? ""}
                    onChange={(e) =>
                      setTicketReplies((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34]"
                  />
                  <div className="flex flex-wrap gap-2">
                    {(["IN_PROGRESS", "RESOLVED", "CLOSED"] as const).map((nextStatus) => (
                      <Button
                        key={nextStatus}
                        type="button"
                        size="sm"
                        variant={nextStatus === "RESOLVED" ? "default" : "outline"}
                        disabled={isPending}
                        onClick={() => {
                          const replyText = ticketReplies[ticket.id] ?? ticket.response ?? "";
                          startTransition(async () => {
                            const res = await replySupportTicketAction({
                              ticketId: ticket.id,
                              status: nextStatus,
                              response: replyText,
                            });
                            if (res.ok) {
                              setTicketList((prev) =>
                                prev.map((item) =>
                                  item.id === ticket.id
                                    ? { ...item, status: nextStatus, response: replyText }
                                    : item
                                )
                              );
                              showFeedback("success", `Ticket marked ${nextStatus}.`);
                              router.refresh();
                            } else {
                              showFeedback("error", res.error || "Failed to update ticket.");
                            }
                          });
                        }}
                        className="h-8 rounded-xl text-[11px]"
                      >
                        Mark {nextStatus.replace("_", " ")}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB 7: GLOBAL AUDIT LOG (Immutable Timeline)
         ══════════════════════════════════════════════════════════ */}
      {activeTab === "audit" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5C4D40]" />
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search action, actor, resource, or gym code…"
                className="h-9.5 w-full rounded-xl border border-[#E5D9C5] bg-white pl-9 pr-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34]"
              />
            </div>
            <span className="font-mono text-[11px] text-[#5C4D40] tabular-nums">
              Latest {filteredAuditLogs.length} events
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white">
            {filteredAuditLogs.length === 0 ? (
              <p className="py-16 text-center text-xs text-[#5C4D40]">
                No audit events match your filter.
              </p>
            ) : (
              <div className="divide-y divide-[#E5D9C5]">
                {filteredAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-2 px-5 py-3.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            log.action.includes("DELETE")
                              ? "destructive"
                              : log.action.includes("STATUS") || log.action.includes("RESET")
                              ? "warning"
                              : "secondary"
                          }
                          className="font-mono text-[10px]"
                        >
                          {log.action}
                        </Badge>
                        <span className="font-semibold text-[#33281E]">
                          {log.actorName}
                        </span>
                        <span className="text-[11px] text-[#5C4D40]">({log.actorRole})</span>
                      </div>
                      <p className="font-mono text-[11px] text-[#5C4D40]">
                        {log.resource}
                        {log.gymCode ? ` · ${log.gymName} (${log.gymCode})` : ""}
                        {log.ipAddress ? ` · ${log.ipAddress}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[#5C4D40] tabular-nums">
                      {new Date(log.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── Slide-Over Tenant Inspector Drawer ─────────────────── */}
      <TenantInspectorDrawer
        gym={selectedGym}
        open={Boolean(selectedGym)}
        onOpenChange={(open) => {
          if (!open) setSelectedGymId(null);
        }}
        isPending={isPending}
        onPlanChange={handlePlanChange}
        onStatusToggle={handleStatusToggle}
        onRequestDelete={(g) => {
          setModalError(null);
          setDeleteConfirmText("");
          setGymToDelete(g);
        }}
      />

      {/* ─── Ctrl+K Platform Command Palette ────────────────────── */}
      <AdminCommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        gyms={gymList.map((g) => ({
          id: g.id,
          name: g.name,
          gymCode: g.gymCode,
          ownerEmail: g.owner.email,
        }))}
        onSelectTab={(tab) => setActiveTab(tab)}
        onSelectGym={(gymId) => setSelectedGymId(gymId)}
        onOpenBroadcast={() => {
          setActiveTab("overview");
          setShowAnnouncementForm(true);
        }}
      />

      {/* ─── Type-to-Confirm: Permanent Gym Wipe ────────────────── */}
      <Dialog
        open={Boolean(gymToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeletingGym) {
            setGymToDelete(null);
            setDeleteConfirmText("");
            setModalError(null);
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5D9C5] bg-white p-6">
          <DialogHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-red-100 text-red-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <DialogTitle className="font-display text-lg font-bold text-[#33281E]">
              Permanently Delete Workspace?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-[#5C4D40]">
              This permanently wipes <strong>{gymToDelete?.name}</strong> and all members, payments, invoices, and logs. It cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            {modalError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 font-medium text-red-900">
                {modalError}
              </div>
            )}

            <div>
              <label
                htmlFor="confirm-gym-code"
                className="mb-1.5 block text-xs text-[#33281E]"
              >
                Type <strong className="font-mono text-red-700">{gymToDelete?.gymCode}</strong> to confirm:
              </label>
              <input
                id="confirm-gym-code"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder={gymToDelete?.gymCode}
                autoComplete="off"
                className="h-10 w-full rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3 font-mono text-xs text-[#33281E] outline-none focus:border-red-500"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeletingGym}
              onClick={() => {
                setGymToDelete(null);
                setDeleteConfirmText("");
                setModalError(null);
              }}
              className="rounded-xl border-[#E5D9C5] text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={
                isDeletingGym ||
                !gymToDelete ||
                deleteConfirmText.trim() !== gymToDelete.gymCode
              }
              onClick={confirmDeleteGym}
              className="rounded-xl text-xs"
            >
              {isDeletingGym ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Wiping…
                </>
              ) : (
                "Wipe Workspace"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Confirm: Delete Member ─────────────────────────────── */}
      <Dialog
        open={Boolean(memberToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeletingMember) {
            setMemberToDelete(null);
            setModalError(null);
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5D9C5] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold text-[#33281E]">
              Delete Member Permanently?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5C4D40]">
              Remove <strong>{memberToDelete?.name}</strong> ({memberToDelete?.memberId}) from {memberToDelete?.gymName}?
            </DialogDescription>
          </DialogHeader>
          {modalError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              {modalError}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeletingMember}
              onClick={() => setMemberToDelete(null)}
              className="rounded-xl border-[#E5D9C5] text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeletingMember}
              onClick={confirmDeleteMember}
              className="rounded-xl text-xs"
            >
              {isDeletingMember ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              Delete Member
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Confirm: Delete User ───────────────────────────────── */}
      <Dialog
        open={Boolean(userToDelete)}
        onOpenChange={(open) => {
          if (!open && !isDeletingUser) {
            setUserToDelete(null);
            setModalError(null);
          }
        }}
      >
        <DialogContent className="max-w-md rounded-2xl border border-[#E5D9C5] bg-white p-6">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold text-[#33281E]">
              Delete User Account?
            </DialogTitle>
            <DialogDescription className="text-xs text-[#5C4D40]">
              Permanently remove <strong>{userToDelete?.email}</strong>? Active gym owners cannot be deleted directly.
            </DialogDescription>
          </DialogHeader>
          {modalError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-900">
              {modalError}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeletingUser}
              onClick={() => setUserToDelete(null)}
              className="rounded-xl border-[#E5D9C5] text-xs"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeletingUser}
              onClick={confirmDeleteUser}
              className="rounded-xl text-xs"
            >
              {isDeletingUser ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
              Delete User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
