"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LifeBuoy, Send, CheckCircle2, Clock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { createSupportTicketAction } from "../operations-actions";

type TicketRow = {
  id: string;
  subject: string;
  description: string;
  status: string;
  priority: string;
  response: string | null;
  resolvedAt: string | null;
  createdAt: string;
  authorName: string;
};

export function SupportClient({ tickets }: { tickets: TicketRow[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [subject, setSubject] = useState("");
  const [priority, setPriority] = useState("NORMAL");
  const [description, setDescription] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createSupportTicketAction({ subject, description, priority });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.error || "Failed to submit ticket." });
        return;
      }
      setSubject("");
      setDescription("");
      setPriority("NORMAL");
      setFeedback({ ok: true, text: "Support ticket created. Our team will respond shortly." });
      router.refresh();
    });
  };

  const inputCls =
    "h-10 w-full rounded-xl border border-[#E5D9C5] bg-white px-3.5 text-xs text-[#33281E] outline-none focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/15";

  return (
    <div className="space-y-6">
      <div className="border-b border-[#E5D9C5] pb-4">
        <h1 className="font-display text-2xl font-bold text-[#33281E] tracking-tight">
          XYRO Platform Support Desk
        </h1>
        <p className="mt-1 text-xs text-[#6B5B4D]">
          Submit billing questions, hardware turnstile requests, or technical tickets directly to XYRO engineers.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* New Ticket Form */}
        <div className="lg:col-span-5 rounded-3xl border border-[#E5D9C5] bg-white p-6">
          <div className="flex items-center gap-2 border-b border-[#E5D9C5] pb-4">
            <LifeBuoy className="h-5 w-5 text-[#8B5E34]" />
            <h2 className="font-display text-base font-bold text-[#33281E]">Open a Support Ticket</h2>
          </div>

          {feedback && (
            <div
              className={`mt-4 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                feedback.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="ticket-subject" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                Subject *
              </label>
              <input
                id="ticket-subject"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Razorpay webhook setup, QR gate config..."
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="ticket-priority" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                Priority
              </label>
              <select
                id="ticket-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className={inputCls}
              >
                <option value="LOW">LOW</option>
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>

            <div>
              <label htmlFor="ticket-desc" className="mb-1.5 block text-[11px] font-mono font-bold uppercase text-[#6B5B4D]">
                Details *
              </label>
              <textarea
                id="ticket-desc"
                required
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened and any error message..."
                className="w-full rounded-xl border border-[#E5D9C5] bg-white p-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/15"
              />
            </div>

            <Button type="submit" disabled={isPending} className="w-full btn-primary h-10 rounded-xl text-white font-bold">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : <Send className="h-3.5 w-3.5 mr-1.5" />}
              Submit Ticket
            </Button>
          </form>
        </div>

        {/* Ticket History */}
        <div className="lg:col-span-7 space-y-3">
          {tickets.length === 0 ? (
            <div className="rounded-3xl border border-[#E5D9C5] bg-white py-16 text-center">
              <p className="font-display text-base font-bold text-[#33281E]">No support tickets yet</p>
              <p className="mt-1 text-xs text-[#6B5B4D]">
                Tickets submitted from your gym workspace will appear here with live status updates.
              </p>
            </div>
          ) : (
            tickets.map((t) => (
              <div key={t.id} className="rounded-3xl border border-[#E5D9C5] bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-bold text-[#33281E]">{t.subject}</h3>
                    <p className="text-[11px] text-[#6B5B4D]">
                      Opened by {t.authorName} · {formatDate(t.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[10px]">
                      {t.priority}
                    </Badge>
                    <Badge
                      variant={
                        t.status === "RESOLVED" || t.status === "CLOSED"
                          ? "success"
                          : t.status === "IN_PROGRESS"
                          ? "warning"
                          : "secondary"
                      }
                      className="font-mono text-[10px]"
                    >
                      {t.status}
                    </Badge>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#33281E]">{t.description}</p>

                {t.response ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                    <p className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      XYRO Support Response
                    </p>
                    <p className="mt-1 leading-relaxed">{t.response}</p>
                  </div>
                ) : (
                  <p className="flex items-center gap-1.5 text-[11px] text-[#6B5B4D]">
                    <Clock className="h-3.5 w-3.5 text-[#8B5E34]" />
                    Awaiting review from platform support
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
