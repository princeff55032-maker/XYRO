import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { CheckInDialog } from "./attendance-form";
import { CheckOutButton } from "./check-out-button";
import { ExportAttendanceButton } from "./export-attendance-button";
import type { Prisma } from "@prisma/client";

type AttendanceRow = Prisma.AttendanceGetPayload<{
  include: { member: { include: { user: { select: { name: true } } } } };
}>;
type MemberRow = Prisma.MemberGetPayload<{
  include: { user: { select: { name: true } } };
}>;
type WeeklyAttendance = { date: Date; _count: number };

export const metadata = { title: "Attendance" };


function toDateInputValue(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const session = await requirePagePermission("members.view");
  const gymId = session.user.gymId!;

  const params = await searchParams;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const requestedDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : null;
  const parsedRequested = requestedDate ? new Date(`${requestedDate}T00:00:00`) : null;
  const isValidRequested =
    parsedRequested !== null && !Number.isNaN(parsedRequested.getTime());

  const dayStart = isValidRequested ? parsedRequested : todayStart;
  const dayEnd = new Date(dayStart.getTime() + 86400000);
  const isToday = dayStart.getTime() === todayStart.getTime();
  const dateParamValue = toDateInputValue(dayStart);

  let dayRows: AttendanceRow[] = [];
  let members: MemberRow[] = [];
  let thisWeek: WeeklyAttendance[] = [];

  try {
    const results = await Promise.all([
      prisma.attendance.findMany({
        where: { gymId, date: { gte: dayStart, lt: dayEnd } },
        include: {
          member: { include: { user: { select: { name: true } } } },
        },
        orderBy: { checkIn: "desc" },
      }),
      prisma.member.findMany({
        where: { gymId, isActive: true },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.attendance.groupBy({
        by: ["date"],
        where: {
          gymId,
          date: { gte: new Date(dayStart.getTime() - 6 * 86400000), lt: dayEnd },
        },
        _count: true,
        orderBy: { date: "desc" },
      }),
    ]);
    dayRows = results[0];
    members = results[1];
    thisWeek = results[2];
  } catch (err) {
    console.error("[AttendancePage Fetch Error]:", err);
  }

  const memberOptions = members.map((m) => ({ id: m.id, label: `${m.user?.name || "Member"} (${m.memberId})` }));

  const totalThisWeek = thisWeek.reduce((a, r) => a + (r._count || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5D9C5] pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#33281E] tracking-tight">Attendance Logs</h1>
          <p className="mt-1 text-xs text-[#5C4D40]">
            <span className="font-mono font-bold text-[#8B5E34] tabular-nums">{dayRows.length}</span> check-in
            {dayRows.length === 1 ? "" : "s"} on {isToday ? "today" : formatDate(dayStart)} ·{" "}
            <span className="font-mono text-[#33281E] font-semibold tabular-nums">{totalThisWeek}</span> in 7d window
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <form action="/attendance" className="flex items-center gap-2">
            <label htmlFor="attendance-date" className="sr-only">
              Select attendance date
            </label>
            <input
              id="attendance-date"
              name="date"
              type="date"
              defaultValue={dateParamValue}
              max={toDateInputValue(todayStart)}
              className="h-9.5 rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs text-[#33281E] outline-none focus:border-[#8B5E34] focus:ring-2 focus:ring-[#8B5E34]/15"
            />
            <button
              type="submit"
              className="inline-flex h-9.5 items-center rounded-xl border border-[#E5D9C5] bg-white px-3 text-xs font-semibold text-[#33281E] hover:bg-[#F3EFEA] cursor-pointer"
            >
              View
            </button>
            {!isToday && (
              <Link
                href="/attendance"
                className="inline-flex h-9.5 items-center rounded-xl px-2 text-xs font-semibold text-[#8B5E34] hover:underline"
              >
                Today
              </Link>
            )}
          </form>
          <ExportAttendanceButton
            data={dayRows.map((a) => ({
              id: a.id,
              memberName: a.member?.user?.name || "Member",
              memberId: a.member?.memberId || "—",
              checkInDate: formatDate(a.date),
              checkInTime: new Date(a.checkIn).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              }),
              method: a.method,
            }))}
          />
          <CheckInDialog members={memberOptions} />
        </div>
      </div>

      {dayRows.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E5D9C5] bg-white px-6 py-16 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] text-[#8B5E34]">
            <CalendarDays className="h-5 w-5" />
          </div>
          <p className="font-display text-base font-bold text-[#33281E]">
            {isToday ? "No check-ins yet today" : `No check-ins on ${formatDate(dayStart)}`}
          </p>
          <p className="max-w-sm text-xs text-[#5C4D40]">
            {isToday
              ? "Scan a member's QR pass or record their entry manually to track floor occupancy."
              : "Pick another date above or return to today's log."}
          </p>
          <div className="mt-2">
            {isToday ? (
              <CheckInDialog members={memberOptions} />
            ) : (
              <Link
                href="/attendance"
                className="inline-flex min-h-[40px] items-center rounded-xl border border-[#E5D9C5] bg-white px-4 text-xs font-semibold text-[#33281E] hover:bg-[#F3EFEA]"
              >
                Back to today
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="overflow-hidden rounded-2xl border border-[#E5D9C5] bg-white lg:col-span-2">
            <div className="border-b border-[#E5D9C5] bg-[#F9F8F6] px-5 py-3.5">
              <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-[#8B5E34]">
                {isToday ? "Today's Verified Entries" : `Verified Entries · ${formatDate(dayStart)}`}
              </h2>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="divide-y divide-[#E5D9C5] md:hidden">
              {dayRows.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#33281E]">
                      {a.member?.user?.name || "Member"}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-[#5C4D40] tabular-nums">
                      {a.checkIn.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                      {a.checkOut && (
                        <span className="ml-1.5 text-[#8B5E34]">
                          → {a.checkOut.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      )}
                    </p>
                    <Badge variant={a.method === "QR_SCAN" ? "info" : "secondary"} className="mt-1.5 font-mono text-[10px]">
                      {a.method.replace("_", " ")}
                    </Badge>
                  </div>
                  <div className="shrink-0">
                    {a.checkOut ? (
                      <Badge variant="secondary" className="font-mono text-[10px]">Checked Out</Badge>
                    ) : (
                      <CheckOutButton attendanceId={a.id} />
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-xs">
                <thead className="sticky top-0 z-10 bg-[#F9F8F6]">
                  <tr className="border-b border-[#E5D9C5]">
                    <th className="h-10 px-6 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Member</th>
                    <th className="h-10 px-4 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Timestamp</th>
                    <th className="h-10 px-4 text-left font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Method</th>
                    <th className="h-10 px-4 text-right font-mono font-bold uppercase tracking-wider text-[#5C4D40] text-[10px]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5D9C5]">
                  {dayRows.map((a) => (
                    <tr key={a.id} className="transition-colors hover:bg-[#FAF9F7]">
                      <td className="px-6 py-3.5 font-semibold text-[#33281E]">{a.member?.user?.name || "Member"}</td>
                      <td className="px-4 py-3.5 text-xs font-mono text-[#5C4D40] tabular-nums">
                        {a.checkIn.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                        {a.checkOut && (
                          <span className="ml-1.5 text-[10px] text-[#8B5E34]">
                            → {a.checkOut.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={a.method === "QR_SCAN" ? "info" : "secondary"} className="font-mono text-[10px]">
                          {a.method.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {a.checkOut ? (
                          <Badge variant="secondary" className="font-mono text-[10px]">Checked Out</Badge>
                        ) : (
                          <CheckOutButton attendanceId={a.id} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#E5D9C5] bg-white p-6">
            <div>
              <h2 className="mb-4 font-mono text-xs font-bold uppercase tracking-wider text-[#8B5E34]">7-Day Trend</h2>
              <div className="flex h-44 items-end gap-2 pt-4">
                {[...Array(7)].map((_, i) => {
                  const d = new Date(dayStart.getTime() - (6 - i) * 86400000);
                  d.setHours(0, 0, 0, 0);
                  const row = thisWeek.find((r) => r.date.getTime() === d.getTime());
                  const count = row?._count ?? 0;
                  const max = Math.max(1, ...thisWeek.map((r) => r._count));
                  return (
                    <div key={i} className="flex flex-1 flex-col items-center gap-2">
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className="w-full rounded-t-lg bg-[#8B5E34] transition-all"
                          style={{ height: `${(count / max) * 100}%`, minHeight: count > 0 ? 8 : 4 }}
                        />
                      </div>
                      <span className="font-mono text-[10px] font-semibold text-[#5C4D40]">
                        {d.toLocaleDateString("en-IN", { weekday: "short" })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
            <p className="mt-4 border-t border-[#E5D9C5] pt-3 font-mono text-xs text-[#5C4D40]">
              Ending {formatDate(dayStart)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
