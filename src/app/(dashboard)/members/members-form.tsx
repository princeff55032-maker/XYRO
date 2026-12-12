"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Plus,
  UserCheck,
  Check,
  Copy,
  Sparkles,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addMemberAction, type MemberCredentials } from "../actions";
import { formatCurrency } from "@/lib/utils";
import { CustomTimeSlotPicker } from "@/components/time-slot-picker";

export function AddMemberDialog({
  plans,
}: {
  plans: { id: string; name: string; price?: number; durationDays?: number }[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [createdCredentials, setCreatedCredentials] =
    useState<MemberCredentials | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    gender: "",
    dateOfBirth: "",
    timeSlot: "",
    customTimeSlot: "",
    address: "",
    planId: "",
    discountType: "NONE" as "NONE" | "FIXED" | "PERCENTAGE",
    discountValue: "",
  });

  function set<K extends keyof typeof form>(k: K, v: (typeof form)[K]) {
    setForm((f) => ({ ...f, [k]: v }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const resolvedTimeSlot =
      form.timeSlot === "CUSTOM"
        ? form.customTimeSlot.trim() || undefined
        : form.timeSlot || undefined;

    const res = await addMemberAction({
      name: form.name,
      email: form.email,
      phone: form.phone,
      gender: form.gender || undefined,
      dateOfBirth: form.dateOfBirth || undefined,
      timeSlot: resolvedTimeSlot,
      address: form.address || undefined,
      planId: form.planId || undefined,
      discountType: form.discountType !== "NONE" ? form.discountType : undefined,
      discountValue: form.discountValue ? parseFloat(form.discountValue) : undefined,
    });
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error ?? "Failed to add member");
      return;
    }

    setCreatedCredentials(res.data);
    setForm({
      name: "",
      email: "",
      phone: "",
      gender: "",
      dateOfBirth: "",
      timeSlot: "",
      customTimeSlot: "",
      address: "",
      planId: "",
      discountType: "NONE",
      discountValue: "",
    });
    router.refresh();
  }

  const selectedPlan = plans.find((p) => p.id === form.planId);

  const copyToClipboard = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const getShareMessage = () => {
    if (!createdCredentials) return "";
    return encodeURIComponent(
      `🏋️ Hi ${createdCredentials.name}, welcome to ${createdCredentials.gymName}!\n\nHere are your XYRO Member Portal details:\n• Member ID: ${createdCredentials.memberId}\n• Email: ${createdCredentials.email}\n• Login Portal: ${typeof window !== "undefined" ? window.location.origin : ""}/login\n\nCheck your email for a link to set your password. Then log in to view your QR pass, workout plans, and membership details!`
    );
  };

  const copyShareMessage = () => {
    navigator.clipboard.writeText(decodeURIComponent(getShareMessage()));
    setCopiedField("share");
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleClose = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      setCreatedCredentials(null);
      setError(null);
    }
  };

  const inputCls =
    "h-10 w-full rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E] placeholder:text-[#6B5B4D]/60 outline-none transition-colors focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/15";

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogTrigger asChild>
        <Button className="h-9.5 rounded-xl btn-primary">
          <Plus className="h-4 w-4 text-white" />
          Enroll Member
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        {createdCredentials ? (
          /* Success & Credentials Display View */
          <div className="space-y-5 py-2">
            <div className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 shadow-sm">
                <Sparkles className="h-6 w-6" />
              </div>
              <DialogTitle className="mt-3 font-display text-xl font-bold text-[#33281E]">
                Member Enrolled Successfully!
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-[#6B5B4D]">
                Member created. A one-time link to set the portal password was sent to their email.
              </DialogDescription>
            </div>

            <div className="rounded-2xl border border-[#E5D9C5] bg-[#F9F8F6] p-4 space-y-3.5">
              <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
                <span className="text-xs font-mono font-semibold text-[#6B5B4D]">Member Name</span>
                <span className="font-bold text-sm text-[#33281E]">
                  {createdCredentials.name}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
                <span className="text-xs font-mono font-semibold text-[#6B5B4D]">Member ID</span>
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="font-mono text-xs">
                    {createdCredentials.memberId}
                  </Badge>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(createdCredentials.memberId, "memberId")
                    }
                    className="p-1 text-[#6B5B4D] hover:text-[#33281E] transition cursor-pointer"
                    title="Copy Member ID"
                    aria-label="Copy member ID"
                  >
                    {copiedField === "memberId" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-2.5">
                <span className="text-xs font-mono font-semibold text-[#6B5B4D]">Login Email</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#33281E]">
                    {createdCredentials.email}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      copyToClipboard(createdCredentials.email, "email")
                    }
                    className="p-1 text-[#6B5B4D] hover:text-[#33281E] transition cursor-pointer"
                    title="Copy Email"
                    aria-label="Copy login email"
                  >
                    {copiedField === "email" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-start justify-between gap-4">
                <span className="text-xs font-mono font-semibold text-[#6B5B4D]">
                  Password Setup
                </span>
                <span
                  className={
                    createdCredentials.setupEmailSent
                      ? "text-right text-xs font-semibold text-emerald-800"
                      : "text-right text-xs font-semibold text-amber-800"
                  }
                >
                  {createdCredentials.setupEmailSent
                    ? "Setup link sent by email"
                    : "Email not sent. Ask the member to use Forgot Password."}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <button
                type="button"
                onClick={copyShareMessage}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-4 py-2.5 text-xs font-bold text-[#33281E] hover:bg-[#F3EFEA] transition cursor-pointer"
              >
                {copiedField === "share" ? (
                  <Check className="h-4 w-4 text-emerald-700" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>{copiedField === "share" ? "Welcome message copied" : "Copy Welcome Message"}</span>
              </button>

              <Button
                variant="outline"
                onClick={() => handleClose(false)}
                className="rounded-xl border-[#E5D9C5] text-[#33281E] hover:bg-[#F3EFEA]"
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          /* Member Creation Form */
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[#8B5E34]" />
                Enroll New Member
              </DialogTitle>
              <DialogDescription>
                Creates member profile, issues a digital dynamic QR pass, and generates secure portal credentials.
              </DialogDescription>
            </DialogHeader>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={onSubmit} className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="member-name" className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Full Name *
                  </label>
                  <input
                    id="member-name"
                    required
                    value={form.name}
                    onChange={(e) => set("name", e.target.value)}
                    placeholder="Aryan Deshmukh"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="member-email" className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Email Address *
                  </label>
                  <input
                    id="member-email"
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => set("email", e.target.value)}
                    placeholder="aryan@domain.com"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="member-phone" className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Phone *
                  </label>
                  <input
                    id="member-phone"
                    required
                    type="tel"
                    value={form.phone}
                    onChange={(e) => set("phone", e.target.value)}
                    placeholder="+91 98765 43210"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Gender
                  </label>
                  <Select
                    value={form.gender || undefined}
                    onValueChange={(v) => set("gender", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MALE">Male</SelectItem>
                      <SelectItem value="FEMALE">Female</SelectItem>
                      <SelectItem value="OTHER">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label htmlFor="member-dob" className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Date of Birth
                  </label>
                  <input
                    id="member-dob"
                    type="date"
                    value={form.dateOfBirth}
                    onChange={(e) => set("dateOfBirth", e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Preferred Time Slot
                  </label>
                  <Select
                    value={form.timeSlot || undefined}
                    onValueChange={(v) => set("timeSlot", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select Preferred Time Slot (Optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Morning (06:00 AM - 09:00 AM)">Morning (06:00 AM - 09:00 AM)</SelectItem>
                      <SelectItem value="Midday (09:00 AM - 12:00 PM)">Midday (09:00 AM - 12:00 PM)</SelectItem>
                      <SelectItem value="Afternoon (12:00 PM - 04:00 PM)">Afternoon (12:00 PM - 04:00 PM)</SelectItem>
                      <SelectItem value="Evening (04:00 PM - 08:00 PM)">Evening (04:00 PM - 08:00 PM)</SelectItem>
                      <SelectItem value="Night (08:00 PM - 10:00 PM)">Night (08:00 PM - 10:00 PM)</SelectItem>
                      <SelectItem value="All Day / Flexible">All Day / Flexible Access</SelectItem>
                      <SelectItem value="CUSTOM">Custom Time Slot...</SelectItem>
                    </SelectContent>
                  </Select>

                  {form.timeSlot === "CUSTOM" && (
                    <CustomTimeSlotPicker
                      value={form.customTimeSlot}
                      onChange={(v) => set("customTimeSlot", v)}
                    />
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="member-address" className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Address
                  </label>
                  <input
                    id="member-address"
                    value={form.address}
                    onChange={(e) => set("address", e.target.value)}
                    placeholder="Street, locality, city"
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-[11px] font-mono font-bold text-[#6B5B4D] uppercase tracking-wider">
                    Membership Plan{" "}
                    <span className="text-[#6B5B4D] font-normal">
                      (optional — activates immediately)
                    </span>
                  </label>
                  <Select
                    value={form.planId || undefined}
                    onValueChange={(v) => set("planId", v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="No plan yet" />
                    </SelectTrigger>
                    <SelectContent>
                      {plans.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name} {p.price !== undefined ? `— ${formatCurrency(p.price)}` : ""} {p.durationDays ? `(${p.durationDays} days)` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  {/* Optional Discount Selector */}
                  {selectedPlan && selectedPlan.price !== undefined && (
                    <div className="mt-3 rounded-2xl border border-[#E5D9C5] bg-[#FAF9F7] p-3 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#33281E]">Plan Base Price:</span>
                        <span className="font-mono font-bold text-[#8B5E34]">{formatCurrency(selectedPlan.price)}</span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-mono font-bold uppercase text-[#6B5B4D]">Discount Mode</label>
                          <Select
                            value={form.discountType}
                            onValueChange={(v) => set("discountType", v as "NONE" | "FIXED" | "PERCENTAGE")}
                          >
                            <SelectTrigger className="h-8 text-xs bg-white">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="NONE">No Discount</SelectItem>
                              <SelectItem value="FIXED">Flat (₹ Amount)</SelectItem>
                              <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        {form.discountType !== "NONE" && (
                          <div>
                            <label htmlFor="member-discount" className="text-[10px] font-mono font-bold uppercase text-[#6B5B4D]">
                              {form.discountType === "PERCENTAGE" ? "Discount (%)" : "Discount (₹)"}
                            </label>
                            <input
                              id="member-discount"
                              type="number"
                              step="any"
                              value={form.discountValue}
                              onChange={(e) => set("discountValue", e.target.value)}
                              placeholder={form.discountType === "PERCENTAGE" ? "e.g. 10" : "e.g. 500"}
                              className="h-8 w-full rounded-xl border border-[#E5D9C5] bg-white px-2.5 text-xs text-[#33281E] outline-none"
                            />
                          </div>
                        )}
                      </div>

                      {form.discountType !== "NONE" && form.discountValue && (
                        <div className="flex items-center justify-between border-t border-[#E5D9C5] pt-2 text-xs font-mono">
                          <span className="text-[#6B5B4D]">Net Payable Amount:</span>
                          <span className="font-bold text-emerald-800 text-sm">
                            {formatCurrency(
                              Math.max(
                                0,
                                selectedPlan.price -
                                  (form.discountType === "PERCENTAGE"
                                    ? (selectedPlan.price * Math.min(100, Math.max(0, parseFloat(form.discountValue) || 0))) / 100
                                    : Math.min(selectedPlan.price, Math.max(0, parseFloat(form.discountValue) || 0)))
                              )
                            )}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <Button type="submit" disabled={loading} className="mt-1 btn-primary h-10 rounded-xl text-white font-bold">
                {loading && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                {loading ? "Enrolling member…" : "Enroll Member & Generate Dynamic Pass"}
              </Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
