"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  CreditCard,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  UserCheck,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { formatDate, getInitials } from "@/lib/utils";

export interface MemberDrawerData {
  id: string;
  memberId: string;
  name: string;
  email: string;
  phone: string;
  gender: string | null;
  timeSlot: string | null;
  address: string | null;
  notes: string | null;
  joinDate: string;
  isActive: boolean;
  trainerName: string | null;
  planName: string | null;
  endDate: string | null;
  daysLeft: number;
}

export function MemberDetailDrawer({
  member,
  children,
}: {
  member: MemberDrawerData;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);

  const cleanPhone = member.phone.replace(/\D/g, "");
  const whatsappHref =
    cleanPhone.length >= 10
      ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}?text=${encodeURIComponent(
          `Hi ${member.name}, checking in from the gym regarding your membership (${member.memberId}).`
        )}`
      : null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="fixed inset-y-0 right-0 left-auto top-0 h-full w-full max-w-md translate-x-0 translate-y-0 overflow-y-auto rounded-none border-l border-[#E5D9C5] bg-[#F9F8F6] p-6 shadow-xl sm:rounded-l-2xl">
        <DialogHeader className="border-b border-[#E5D9C5] pb-4 text-left">
          <div className="flex items-start gap-3.5 pr-6">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#8B5E34] font-display text-sm font-bold text-white">
              {getInitials(member.name)}
            </div>
            <div className="min-w-0">
              <DialogTitle className="truncate font-display text-lg font-bold text-[#33281E]">
                {member.name}
              </DialogTitle>
              <DialogDescription className="mt-0.5 flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono font-bold text-[#8B5E34]">{member.memberId}</span>
                <Badge variant={member.isActive ? "success" : "destructive"} className="text-[10px]">
                  {member.isActive ? "Active" : "Inactive"}
                </Badge>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-5 space-y-5">
          {/* Quick Contact Bar */}
          <div className="flex flex-wrap gap-2">
            {member.phone && (
              <a
                href={`tel:${member.phone}`}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] transition-colors hover:border-[#8B5E34]"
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
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            )}
            {member.email && (
              <a
                href={`mailto:${member.email}`}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] transition-colors hover:border-[#8B5E34]"
              >
                <Mail className="h-3.5 w-3.5 text-[#8B5E34]" />
                Email
              </a>
            )}
          </div>

          {/* Membership Card */}
          <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
                Active Membership
              </span>
              {member.planName && (
                <Badge variant="outline" className="font-mono text-[10px] text-[#8B5E34]">
                  {member.planName}
                </Badge>
              )}
            </div>
            {member.planName ? (
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-display text-2xl font-bold text-[#33281E] tabular-nums">
                  {member.daysLeft > 0 ? `${member.daysLeft}d left` : "Expired"}
                </p>
                <p className="font-mono text-[11px] text-[#5C4D40]">
                  Ends {member.endDate ? formatDate(member.endDate) : "—"}
                </p>
              </div>
            ) : (
              <p className="text-xs text-[#5C4D40]">No active membership assigned yet.</p>
            )}
          </div>

          {/* Profile Details */}
          <div className="rounded-2xl border border-[#E5D9C5] bg-white p-4 space-y-3 text-xs">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C4D40]">
              Profile Details
            </p>
            <div className="space-y-2.5 text-[#33281E]">
              <div className="flex items-center gap-2.5">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                <span className="truncate">{member.email || "—"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                <span className="font-mono tabular-nums">{member.phone || "—"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                <span>Joined {formatDate(member.joinDate)}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Clock className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                <span>{member.timeSlot || "Flexible / All Day"}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                <span>Coach: {member.trainerName || "Unassigned"}</span>
              </div>
              {member.address && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8B5E34]" />
                  <span>{member.address}</span>
                </div>
              )}
            </div>
            {member.notes && (
              <div className="border-t border-[#E5D9C5] pt-3">
                <p className="font-mono text-[10px] font-bold uppercase text-[#5C4D40]">Notes</p>
                <p className="mt-1 text-xs leading-relaxed text-[#5C4D40]">{member.notes}</p>
              </div>
            )}
          </div>

          {/* Fast Navigation */}
          <div className="grid grid-cols-2 gap-2.5">
            <Link
              href="/payments"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] transition-colors hover:border-[#8B5E34]"
            >
              <CreditCard className="h-3.5 w-3.5 text-[#8B5E34]" />
              Payments Ledger
            </Link>
            <Link
              href="/attendance"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] transition-colors hover:border-[#8B5E34]"
            >
              <Clock className="h-3.5 w-3.5 text-[#8B5E34]" />
              Attendance Logs
            </Link>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
