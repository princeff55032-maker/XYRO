"use client";

import { useState } from "react";
import { Sparkles, CheckCircle2, Loader2, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createLeadAction } from "@/app/(dashboard)/actions";

const inputCls =
  "mt-1.5 h-11 w-full rounded-xl border border-[#E5D9C5] bg-white px-3.5 text-sm text-[#33281E] placeholder:text-[#6B5B4D]/70 outline-none transition-colors focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/20";

const labelCls = "text-[11px] font-semibold uppercase tracking-wider text-[#6B5B4D]";

export function PublicTrialForm({
  gymCode,
  gymName,
  gymAddress,
  referredBy,
}: {
  gymCode: string;
  gymName: string;
  gymAddress: string | null;
  referredBy?: string;
}) {
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    trialDate: "",
    notes: "",
  });
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const combinedNotes = [
      referredBy ? `[REF: ${referredBy}]` : "",
      formData.notes.trim(),
    ]
      .filter(Boolean)
      .join(" ");

    const res = await createLeadAction({
      gymCode,
      name: formData.name,
      phone: formData.phone,
      email: formData.email || undefined,
      source: referredBy ? "REFERRAL" : "WEBSITE_TRIAL",
      trialDate: formData.trialDate || undefined,
      notes: combinedNotes || undefined,
    });

    setLoading(false);
    if (!res.ok) {
      setError(res.error || "Failed to book your trial pass. Please try again.");
    } else {
      setSubmitted(true);
    }
  };

  if (submitted) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-white p-8 text-center shadow-[0_12px_40px_rgba(51,40,30,0.06)]">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-bold text-[#33281E]">Your free trial is booked</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#6B5B4D]">
          Welcome to <strong className="text-[#8B5E34]">{gymName}</strong>. Our reception desk has
          your guest pass. Visit the gym and show this confirmation.
        </p>

        <div className="mx-auto mt-5 max-w-xs space-y-1 rounded-2xl border border-[#E5D9C5] bg-[#F9F8F6] p-4 text-left text-xs">
          <div className="text-[#6B5B4D]">
            Name: <strong className="text-[#33281E]">{formData.name}</strong>
          </div>
          <div className="text-[#6B5B4D]">
            Phone: <strong className="text-[#33281E]">{formData.phone}</strong>
          </div>
          {formData.trialDate && (
            <div className="text-[#6B5B4D]">
              Reserved date: <strong className="text-[#8B5E34]">{formData.trialDate}</strong>
            </div>
          )}
        </div>

        <p className="pt-4 text-xs text-[#6B5B4D]">
          {gymAddress || "Ask the front desk for an equipment orientation."}
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-[#E5D9C5] bg-white p-6 shadow-[0_12px_40px_rgba(51,40,30,0.06)] md:p-8">
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-[#8B5E34]">
        <Sparkles className="h-4 w-4" />
        <span>100% free guest workout pass</span>
      </div>

      <h2 className="font-display text-2xl font-bold text-[#33281E] md:text-3xl">
        Claim your free 1-day trial at {gymName}
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-[#6B5B4D]">
        Try the strength area, cardio zone and group sessions.
      </p>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label htmlFor="trial-name" className={labelCls}>
            Your full name
          </label>
          <input
            id="trial-name"
            type="text"
            required
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Amit Kumar"
            className={inputCls}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="trial-phone" className={labelCls}>
              Phone number
            </label>
            <input
              id="trial-phone"
              type="tel"
              required
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="+91 98765 43210"
              className={inputCls}
            />
          </div>

          <div>
            <label htmlFor="trial-email" className={labelCls}>
              Email address
            </label>
            <input
              id="trial-email"
              type="email"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              placeholder="you@example.com"
              className={inputCls}
            />
          </div>
        </div>

        <div>
          <label htmlFor="trial-date" className={labelCls}>
            Preferred trial date
          </label>
          <input
            id="trial-date"
            type="date"
            min={new Date().toISOString().slice(0, 10)}
            value={formData.trialDate}
            onChange={(e) => setFormData({ ...formData, trialDate: e.target.value })}
            className={inputCls}
          />
        </div>

        <div>
          <label htmlFor="trial-goal" className={labelCls}>
            Fitness goal (optional)
          </label>
          <input
            id="trial-goal"
            type="text"
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            placeholder="e.g. Weight loss, muscle building, stamina"
            className={inputCls}
          />
        </div>

        <Button type="submit" disabled={loading} className="btn-primary mt-2 h-12 w-full text-sm font-bold text-white">
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Reserving your pass…
            </>
          ) : (
            <>
              <span>Get free 1-day pass</span>
              <ArrowRight className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </form>
    </div>
  );
}
