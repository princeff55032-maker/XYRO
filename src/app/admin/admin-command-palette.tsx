"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  BarChart3,
  LifeBuoy,
  Megaphone,
  ScrollText,
  Search,
  Users,
  Dumbbell,
  Activity,
  CornerDownLeft,
} from "lucide-react";

type TabKey = "overview" | "revenue" | "gyms" | "members" | "users" | "support" | "audit";

export interface PaletteGymItem {
  id: string;
  name: string;
  gymCode: string;
  ownerEmail: string;
}

export function AdminCommandPalette({
  open,
  onOpenChange,
  gyms,
  onSelectTab,
  onSelectGym,
  onOpenBroadcast,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  gyms: PaletteGymItem[];
  onSelectTab: (tab: TabKey) => void;
  onSelectGym: (gymId: string) => void;
  onOpenBroadcast: () => void;
}) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const commands = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base: Array<{
      id: string;
      group: string;
      label: string;
      meta: string;
      icon: typeof Activity;
      run: () => void;
    }> = [
      { id: "tab-overview", group: "Navigate", label: "Command Center Overview", meta: "Ops & triage", icon: Activity, run: () => onSelectTab("overview") },
      { id: "tab-revenue", group: "Navigate", label: "Revenue & Analytics", meta: "MRR & rankings", icon: BarChart3, run: () => onSelectTab("revenue") },
      { id: "tab-gyms", group: "Navigate", label: "Tenants (Gyms)", meta: `${gyms.length} workspaces`, icon: Building2, run: () => onSelectTab("gyms") },
      { id: "tab-members", group: "Navigate", label: "Global Members", meta: "Cross-tenant search", icon: Dumbbell, run: () => onSelectTab("members") },
      { id: "tab-users", group: "Navigate", label: "Users & Security", meta: "Suspensions & resets", icon: Users, run: () => onSelectTab("users") },
      { id: "tab-support", group: "Navigate", label: "Support Queue", meta: "Gym tickets", icon: LifeBuoy, run: () => onSelectTab("support") },
      { id: "tab-audit", group: "Navigate", label: "Global Audit Log", meta: "Platform events", icon: ScrollText, run: () => onSelectTab("audit") },
      { id: "act-broadcast", group: "Actions", label: "Broadcast Platform Announcement", meta: "All active gyms", icon: Megaphone, run: () => onOpenBroadcast() },
    ];

    const tenantItems = gyms.map((g) => ({
      id: `gym-${g.id}`,
      group: "Jump to Tenant",
      label: g.name,
      meta: `${g.gymCode} · ${g.ownerEmail}`,
      icon: Building2,
      run: () => onSelectGym(g.id),
    }));

    const all = [...base, ...tenantItems];
    if (!q) return all.slice(0, 12);
    return all
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.meta.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, gyms, onSelectTab, onSelectGym, onOpenBroadcast]);

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onOpenChange(!open);
      } else if (e.key === "Escape" && open) {
        e.preventDefault();
        onOpenChange(false);
      }
    };
    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [open, onOpenChange]);

  const safeIndex = commands.length > 0 ? Math.min(activeIndex, commands.length - 1) : 0;

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-[#231B14]/55 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={() => onOpenChange(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Control Plane Command Palette"
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#E5D9C5] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#8B5E34]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setActiveIndex((prev) => (commands.length ? (prev + 1) % commands.length : 0));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActiveIndex((prev) =>
                  commands.length ? (prev - 1 + commands.length) % commands.length : 0
                );
              } else if (e.key === "Enter" && commands[safeIndex]) {
                e.preventDefault();
                commands[safeIndex].run();
                setQuery("");
                onOpenChange(false);
              }
            }}
            placeholder="Jump to a gym, tab, or action..."
            className="w-full bg-transparent text-sm text-[#33281E] placeholder:text-[#5C4D40]/60 outline-none"
          />
          <kbd className="rounded-md border border-[#E5D9C5] bg-[#F9F8F6] px-1.5 py-0.5 font-mono text-[10px] text-[#5C4D40]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {commands.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#5C4D40]">
              No matching tenants, views, or commands.
            </p>
          ) : (
            commands.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.run();
                    setQuery("");
                    onOpenChange(false);
                  }}
                  className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    active ? "bg-[#F3EFEA] text-[#33281E]" : "text-[#5C4D40] hover:bg-[#F9F8F6]"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E5D9C5] bg-white text-[#8B5E34]">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#33281E]">{item.label}</p>
                      <p className="truncate font-mono text-[10px] text-[#5C4D40]">{item.meta}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="hidden rounded-full bg-white px-2 py-0.5 font-mono text-[9px] font-semibold text-[#5C4D40] border border-[#E5D9C5] sm:inline">
                      {item.group}
                    </span>
                    {active && <CornerDownLeft className="h-3.5 w-3.5 text-[#8B5E34]" />}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
