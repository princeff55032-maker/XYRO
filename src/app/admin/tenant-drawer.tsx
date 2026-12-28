"use client";

import { useState } from "react";
import {
  Building2,
  CreditCard,
  ExternalLink,
  Mail,
  MessageCircle,
  Phone,
  ShieldAlert,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserCheck,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate, getInitials } from "@/lib/utils";
import type { GymStatus, SubscriptionPlan } from "@prisma/client";

export interface TenantDrawerGym {
  id: string;
  name: string;
  gymCode: string;
  slug: string;
  email: string;
  phone: string;
  city: string | null;
  state: string | null;
  status: GymStatus;
  createdAt: Date;
  owner: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    lastLoginAt: Date | null;
  };
  subscription: {
    plan: SubscriptionPlan;
    status: string;
    price: number;
    endDate: Date;
  } | null;
  _count: {
    members: number;
    trainers: number;
    payments: number;
    attendance: number;
  };
  totalRevenue: number;
  thisMonthRevenue: number;
  lastMonthRevenue: number;
  activeMembers: number;
  totalMembers: number;
  newMembersThisMonth: number;
  lastPaymentDate: Date | null;
  daysSinceOwnerLogin: number;
  healthStatus: "healthy" | "at_risk" | "inactive";
  healthScore: number;
  avgRevenuePerMember: number;
}

export function TenantInspectorDrawer({
  gym,
  open,
  onOpenChange,
  isPending,
  onPlanChange,
  onStatusToggle,
  onRequestDelete,
}: {
  gym: TenantDrawerGym | null;
  open: boolean;
  onOpenChange: (next: boolean) => void;
  isPending: boolean;
  onPlanChange: (gymId: string, plan: SubscriptionPlan) => void;
  onStatusToggle: (gymId: string, status: GymStatus) => void;
  onRequestDelete: (gym: TenantDrawerGym) => void;
}) {
  const [tab, setTab] = useState<"overview" | "billing" | "controls">("overview");

  if (!gym) return null;

  const ownerPhone = (gym.owner.phone || gym.phone || "").replace(/\D/g, "");
  const whatsappHref =
    ownerPhone.length >= 10
      ? `https://wa.me/${ownerPhone.length === 10 ? `91${ownerPhone}` : ownerPhone}?text=${encodeURIComponent(
          `Hi ${gym.owner.name}, reaching out from XYRO regarding ${gym.name} (${gym.gymCode}).`
        )}`
      : null;

  const revDelta =
    gym.lastMonthRevenue > 0
      ? Math.round(((gym.thisMonthRevenue - gym.lastMonthRevenue) / gym.lastMonthRevenue) * 100)
      : gym.thisMonthRevenue > 0
      ? 100
      : 0;

  const scoreRingColor =
    gym.healthScore >= 75
      ? "border-emerald-500 text-emerald-800 bg-emerald-50"
      : gym.healthScore >= 45
      ? "border-amber-500 text-amber-800 bg-amber-50"
      : "border-red-500 text-red-700 bg-red-50";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="fixed inset-y-0 right-0 left-auto top-0 h-full w-full max-w-lg translate-x-0 translate-y-0 overflow-y-auto rounded-none border-l border-[#E5D9C5] bg-[#F9F8F6] p-0 shadow-2xl sm:rounded-l-2xl">
        {/* Espresso Header */}
        <div className="bg-[#231B14] px-6 py-5 text-white">
          <DialogHeader className="text-left">
            <div className="flex items-start justify-between gap-3 pr-8">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#8B5E34] font-display text-sm font-bold text-white">
                  {getInitials(gym.name)}
                </div>
                <div className="min-w-0">
                  <DialogTitle className="truncate font-display text-lg font-bold text-white">
                    {gym.name}
                  </DialogTitle>
                  <DialogDescription className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#E5D9C5]">
                    <span>{gym.gymCode}</span>
                    <span>·</span>
                    <span>{gym.subscription?.plan || "FREE"}</span>
                  </DialogDescription>
                </div>
              </div>
              <div
                className={`flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl border-2 font-mono tabular-nums ${scoreRingColor}`}
                title="Composite Health Score (0–100)"
              >
                <span className="text-sm font-bold leading-none">{gym.healthScore}</span>
                <span className="text-[8px] font-semibold uppercase tracking-wide">Health</span>
              </div>
            </div>
          </DialogHeader>

          {/* Drawer Tabs */}
          <div className="mt-5 flex items-center gap-1 rounded-xl bg-[#33281E] p-1">
            {[
              { id: "overview" as const, label: "Overview", icon: Building2 },
              { id: "billing" as const, label: "Billing & Tier", icon: CreditCard },
              { id: "controls" as const, label: "Owner & Controls", icon: ShieldAlert },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active ? "bg-white text-[#33281E]" : "text-[#E5D9C5] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-5 p-6">
          {tab === "overview" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E5D9C5] bg-white p-4">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                    Total GMV
                  </p>
                  <p className="mt-1.5 font-display text-xl font-bold text-emerald-800 tabular-nums">
                    {formatCurrency(gym.totalRevenue)}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-[#5C4D40]">
                    {revDelta >= 0 ? (
                      <TrendingUp className="h-3 w-3 text-emerald-700" />
                    ) : (
                      <TrendingDown className="h-3 w-3 text-red-600" />
                    )}
                    <span className="tabular-nums">
                      {revDelta > 0 ? `+${revDelta}%` : `${revDelta}%`} MoM
                    </span>
                  </p>
                </div>

                <div className="rounded-xl border border-[#E5D9C5] bg-white p-4">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                    Active / Total
                  </p>
                  <p className="mt-1.5 font-display text-xl font-bold text-[#33281E] tabular-nums">
                    {gym.activeMembers} / {gym.totalMembers}
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-700 font-medium tabular-nums">
                    +{gym.newMembersThisMonth} this month
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`/gym/${encodeURIComponent(gym.gymCode)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] transition hover:border-[#8B5E34]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#8B5E34]" />
                  Public Gym Page
                </a>
                <a
                  href={`/trial/${encodeURIComponent(gym.gymCode)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] transition hover:border-[#8B5E34]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#8B5E34]" />
                  Trial Booking Link
                </a>
              </div>

              <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4 space-y-2.5 text-xs">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                  Operational Telemetry
                </p>
                {[
                  { label: "Status", value: gym.status },
                  { label: "Health Tier", value: gym.healthStatus.replace("_", " ").toUpperCase() },
                  { label: "This Month GMV", value: formatCurrency(gym.thisMonthRevenue) },
                  { label: "Last Month GMV", value: formatCurrency(gym.lastMonthRevenue) },
                  { label: "Avg Rev / Member", value: formatCurrency(gym.avgRevenuePerMember) },
                  { label: "Total Check-ins", value: gym._count.attendance.toLocaleString("en-IN") },
                  { label: "Trainers", value: String(gym._count.trainers) },
                  { label: "Owner Last Login", value: gym.daysSinceOwnerLogin < 999 ? `${gym.daysSinceOwnerLogin}d ago` : "Never" },
                  { label: "Last Payment", value: gym.lastPaymentDate ? formatDate(gym.lastPaymentDate) : "None yet" },
                  { label: "Location", value: gym.city ? `${gym.city}${gym.state ? `, ${gym.state}` : ""}` : "Not set" },
                  { label: "Joined XYRO", value: formatDate(gym.createdAt) },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-2 border-b border-[#E5D9C5]/60 py-1.5 last:border-b-0"
                  >
                    <span className="text-[#5C4D40]">{row.label}</span>
                    <span className="font-mono font-semibold text-[#33281E] tabular-nums">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === "billing" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                    Current SaaS Subscription
                  </span>
                  <Badge
                    variant={gym.subscription?.status === "ACTIVE" ? "success" : "secondary"}
                    className="font-mono text-[10px]"
                  >
                    {gym.subscription?.status || "FREE"}
                  </Badge>
                </div>
                <p className="font-display text-2xl font-bold text-[#33281E]">
                  {gym.subscription?.plan || "FREE"}
                  <span className="ml-2 font-mono text-sm font-semibold text-[#8B5E34] tabular-nums">
                    {formatCurrency(gym.subscription?.price || 0)}/mo
                  </span>
                </p>
                {gym.subscription?.endDate && (
                  <p className="text-xs text-[#5C4D40]">
                    Current cycle ends {formatDate(gym.subscription.endDate)}
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5 space-y-3">
                <label
                  htmlFor="drawer-plan-select"
                  className="block font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]"
                >
                  Manual Tier Override
                </label>
                <select
                  id="drawer-plan-select"
                  disabled={isPending}
                  value={gym.subscription?.plan || "FREE"}
                  onChange={(e) => onPlanChange(gym.id, e.target.value as SubscriptionPlan)}
                  className="h-11 w-full rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3 text-xs font-semibold text-[#33281E] outline-none focus:border-[#8B5E34]"
                >
                  <option value="FREE">FREE — ₹0 / mo</option>
                  <option value="STARTER">STARTER — ₹1,499 / mo</option>
                  <option value="PRO">PRO — ₹3,499 / mo</option>
                  <option value="BUSINESS">BUSINESS — ₹7,999 / mo</option>
                </select>
                <p className="text-[11px] leading-relaxed text-[#5C4D40]">
                  Changing the tier immediately activates a 30-day cycle and writes an immutable entry to the platform Audit Log.
                </p>
              </div>
            </div>
          )}

          {tab === "controls" && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5 space-y-3">
                <div className="flex items-center gap-2.5">
                  <UserCheck className="h-4 w-4 text-[#8B5E34]" />
                  <div>
                    <p className="text-sm font-bold text-[#33281E]">{gym.owner.name}</p>
                    <p className="text-xs text-[#5C4D40]">{gym.owner.email}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {ownerPhone && (
                    <a
                      href={`tel:${ownerPhone}`}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3 text-xs font-semibold text-[#33281E] hover:border-[#8B5E34]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#8B5E34]" />
                      Call
                    </a>
                  )}
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                  <a
                    href={`mailto:${gym.owner.email}`}
                    className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-3 text-xs font-semibold text-[#33281E] hover:border-[#8B5E34]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#8B5E34]" />
                    Email
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5 space-y-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                  Access Status
                </p>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#33281E]">
                      Workspace is currently {gym.status}
                    </p>
                    <p className="text-[11px] text-[#5C4D40]">
                      Suspending blocks staff and member logins until re-activated.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={gym.status === "ACTIVE" ? "destructive" : "secondary"}
                    disabled={isPending}
                    onClick={() => onStatusToggle(gym.id, gym.status)}
                    className="h-9 shrink-0 rounded-xl text-xs"
                  >
                    {gym.status === "ACTIVE" ? "Suspend" : "Activate"}
                  </Button>
                </div>
              </div>

              <div className="rounded-2xl border border-red-200 bg-red-50/70 p-5 space-y-3">
                <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-red-800">
                  Danger Zone
                </p>
                <p className="text-xs leading-relaxed text-red-900">
                  Permanently wipe this workspace and all cascaded member, payment, invoice, and attendance records. Requires typing <strong>{gym.gymCode}</strong> to confirm.
                </p>
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={isPending}
                  onClick={() => {
                    onOpenChange(false);
                    onRequestDelete(gym);
                  }}
                  className="h-9 rounded-xl text-xs"
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  Delete {gym.gymCode} Permanently
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
