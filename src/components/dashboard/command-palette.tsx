"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  LayoutDashboard,
  Users,
  UserPlus,
  Calendar,
  BadgePercent,
  CreditCard,
  Wallet,
  ScanLine,
  MonitorCheck,
  Dumbbell,
  Salad,
  Wrench,
  Settings,
  LifeBuoy,
} from "lucide-react";
import { hasPermission, type Permission } from "@/lib/permissions";

const COMMAND_ITEMS: Array<{
  href: string;
  label: string;
  group: string;
  permission: Permission;
  icon: typeof LayoutDashboard;
}> = [
  { href: "/dashboard", label: "Overview", group: "Operations", permission: "analytics.view", icon: LayoutDashboard },
  { href: "/members", label: "Members Directory", group: "Operations", permission: "members.view", icon: Users },
  { href: "/leads", label: "Trial Leads CRM", group: "Operations", permission: "leads.manage", icon: UserPlus },
  { href: "/classes", label: "Classes & Schedule", group: "Operations", permission: "classes.manage", icon: Calendar },
  { href: "/plans", label: "Membership Plans", group: "Commerce", permission: "settings.manage", icon: BadgePercent },
  { href: "/payments", label: "Payments Ledger", group: "Commerce", permission: "payments.view", icon: CreditCard },
  { href: "/expenses", label: "Expenses & Net Profit", group: "Commerce", permission: "expenses.manage", icon: Wallet },
  { href: "/attendance", label: "Attendance Logs", group: "Access", permission: "members.view", icon: ScanLine },
  { href: "/kiosk", label: "QR Check-In Kiosk", group: "Access", permission: "access_control.manage", icon: MonitorCheck },
  { href: "/trainers", label: "Trainers", group: "Coaching", permission: "trainers.view", icon: Dumbbell },
  { href: "/workouts", label: "Workouts & Diets", group: "Coaching", permission: "workouts.manage", icon: Salad },
  { href: "/equipment", label: "Equipment Inventory", group: "System", permission: "equipment.manage", icon: Wrench },
  { href: "/settings", label: "Gym Settings & Billing", group: "System", permission: "settings.manage", icon: Settings },
  { href: "/support", label: "Support Desk", group: "System", permission: "settings.manage", icon: LifeBuoy },
];

export function CommandPalette({ userRole }: { userRole?: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => {
          const next = !prev;
          if (next) {
            setQuery("");
            setActiveIndex(0);
          }
          return next;
        });
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onOpenEvent = () => {
      setQuery("");
      setActiveIndex(0);
      setOpen(true);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("xyro:open-command-palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("xyro:open-command-palette", onOpenEvent);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMMAND_ITEMS.filter(
      (item) =>
        hasPermission(userRole ?? undefined, item.permission) &&
        (!q || item.label.toLowerCase().includes(q) || item.group.toLowerCase().includes(q))
    );
  }, [query, userRole]);

  const safeActiveIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[90] flex items-start justify-center bg-[#231A11]/40 backdrop-blur-xs pt-20 px-4"
      onClick={() => setOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white shadow-[0_24px_60px_rgba(35,26,17,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#E5D9C5] px-4 py-3">
          <Search className="h-4 w-4 text-[#8B5E34]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (filtered.length === 0) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => (prev + 1) % filtered.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
              } else if (e.key === "Enter") {
                e.preventDefault();
                const target = filtered[safeActiveIndex];
                if (target) {
                  setOpen(false);
                  setQuery("");
                  router.push(target.href);
                }
              }
            }}
            placeholder="Jump to page or module…"
            className="w-full bg-transparent text-sm text-[#33281E] placeholder:text-[#6B5B4D] outline-none"
          />
          <kbd className="rounded border border-[#E5D9C5] bg-[#F9F8F6] px-1.5 py-0.5 font-mono text-[10px] text-[#5C4D40]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2" role="listbox">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5C4D40]">No matching workspace pages.</p>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === safeActiveIndex;
              return (
                <button
                  key={item.href}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    setOpen(false);
                    setQuery("");
                    router.push(item.href);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs text-[#33281E] cursor-pointer ${
                    isSelected ? "bg-[#F3EFEA]" : "hover:bg-[#F3EFEA]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 font-semibold">
                    <Icon className="h-4 w-4 text-[#8B5E34]" />
                    <span>{item.label}</span>
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#5C4D40]">{item.group}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
