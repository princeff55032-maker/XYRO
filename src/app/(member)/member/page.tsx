import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import prisma from "@/lib/db";
import {
  Clock,
  Dumbbell,
  Salad,
  UserCheck,
  Flame,
  CheckCircle,
  Receipt,
  } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatCurrency, daysRemaining } from "@/lib/utils";
import { MemberQrPass } from "./qr-pass";
import { MemberPaymentCheckout } from "./member-payment-checkout";
import { DailyProgressTracker } from "./daily-progress-tracker";
import { WeeklyConsistencyCard } from "@/components/member/weekly-consistency-card";
import { WorkoutSessionCard } from "@/components/member/workout-session-card";
import { ReferralShareCard } from "@/components/member/referral-share-card";
import { MemberGreeting } from "@/components/member/member-greeting";
import type { Prisma } from "@prisma/client";

type MemberPortalRow = Prisma.MemberGetPayload<{
  include: {
    gym: true;
    user: true;
    assignedTrainer: { include: { user: { select: { name: true; email: true; phone: true } } } };
    memberships: { include: { plan: true } };
    attendance: true;
    progressRecords: true;
    workoutPlans: { include: { exercises: true } };
    dietPlans: { include: { meals: true } };
    payments: { include: { invoice: true } };
  };
}>;

export const metadata = {
  title: "Member Portal",
};

function countWeeklyCheckins(records: Array<{ date: Date }>): number {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  return records.filter((a) => new Date(a.date) >= cutoff).length;
}

export default async function MemberPortalPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/member");
  }

  // Fetch complete member profile and records
  let member: MemberPortalRow | null = null;
  let totalCheckins = 0;
  let weeklyCheckins = 0;
  try {
    member = await prisma.member.findUnique({
      where: { userId: session.user.id },
      include: {
        gym: true,
        user: true,
        assignedTrainer: {
          include: {
            user: { select: { name: true, email: true, phone: true } },
          },
        },
        memberships: {
          include: { plan: true },
          orderBy: { createdAt: "desc" },
          take: 5,
        },
        attendance: {
          orderBy: { date: "desc" },
          take: 10,
        },
        progressRecords: {
          orderBy: { date: "desc" },
          take: 30,
        },
        workoutPlans: {
          where: { isActive: true },
          include: { exercises: { orderBy: { sortOrder: "asc" } } },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        dietPlans: {
          where: { isActive: true },
          include: { meals: { orderBy: { sortOrder: "asc" } } },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        payments: {
          orderBy: { createdAt: "desc" },
          take: 5,
          include: { invoice: true },
        },
      },
    });
    if (member) {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const [totalCount, weekCount] = await Promise.all([
        prisma.attendance.count({ where: { memberId: member.id, gymId: member.gymId } }),
        prisma.attendance.count({
          where: { memberId: member.id, gymId: member.gymId, date: { gte: sevenDaysAgo } },
        }),
      ]);
      totalCheckins = totalCount;
      weeklyCheckins = weekCount;
    }
  } catch (err) {
    console.error("[MemberPortalPage Fetch Error]:", err);
  }

  if (!member) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-[#E5D9C5] bg-white p-12 py-20 text-center">
        <p className="font-display text-xl font-bold text-[#33281E]">
          Member Profile Not Found
        </p>
        <p className="max-w-sm text-xs text-[#5C4D40]">
          Your account is not linked to any active gym member record yet. Please contact
          your gym administrator to register your pass.
        </p>
      </div>
    );
  }

  const activeMembership = member.memberships?.find((m) => m.status === "ACTIVE");
  const daysLeft = activeMembership ? daysRemaining(activeMembership.endDate) : 0;
  const isPassValid = Boolean(member.isActive && activeMembership && daysLeft > 0);

  const currentWorkout = member.workoutPlans?.[0];
  const currentDiet = member.dietPlans?.[0];
  const attendanceList = member.attendance || [];
  const paymentsList = member.payments || [];
  const progressList = member.progressRecords || [];
  const resolvedWeeklyCheckins = weeklyCheckins || countWeeklyCheckins(attendanceList);
  const resolvedTotalCheckins = totalCheckins || attendanceList.length;

  const firstName = (member.user?.name || "Member").trim().split(/\s+/)[0];

  return (
    <div className="space-y-8 pb-20 md:pb-6">
      {/* Adaptive Time-of-Day Greeting & Single Priority Cue */}
      <MemberGreeting
        firstName={firstName}
        gymName={member.gym?.name || "your gym"}
        isPassValid={isPassValid}
        daysLeft={daysLeft}
        hasWorkout={Boolean(currentWorkout?.exercises && currentWorkout.exercises.length > 0)}
      />

      {/* 1. Digital QR Pass Banner */}
      <div id="qr-pass" className="scroll-mt-20">
        <MemberQrPass
          memberId={member.memberId}
          memberName={member.user?.name || "Member"}
          gymName={member.gym?.name || "Gym"}
          gymCode={member.gym?.gymCode || "XYRO-001"}
          planName={activeMembership?.plan?.name}
          timeSlot={member.timeSlot}
          isValid={isPassValid}
        />
      </div>

      {/* Weekly Consistency & Streak Ring */}
      <WeeklyConsistencyCard
        weeklyCheckins={resolvedWeeklyCheckins}
        totalRecentVisits={resolvedTotalCheckins}
      />

      {/* 2. Membership Status & Quick Metric Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
              Membership Status
            </span>
            <Badge variant={isPassValid ? "success" : "destructive"}>
              {activeMembership?.status || "NO PLAN"}
            </Badge>
          </div>
          <p className="mt-3 font-display text-xl font-bold text-[#33281E]">
            {activeMembership?.plan?.name || "Expired"}
          </p>
          <p className="mt-1 text-xs text-[#5C4D40]">
            {activeMembership
              ? `Valid until ${formatDate(activeMembership.endDate)}`
              : "Contact reception to renew"}
          </p>
          <div className="mt-3">
            <MemberPaymentCheckout
              memberName={member.user?.name || "Member"}
              gymName={member.gym?.name || "Gym"}
              currentPlanName={activeMembership?.plan?.name}
              planPrice={
                activeMembership?.plan?.price ? Number(activeMembership.plan.price) : undefined
              }
            />
          </div>
        </div>


        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
              Days Remaining
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
              <Clock className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-[#8B5E34] tabular-nums">
            {daysLeft} Days
          </p>
          <p className="mt-1 text-xs text-[#5C4D40]">
            {daysLeft <= 7 && daysLeft > 0 ? "Renewal due soon" : "Active & in good standing"}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
              Total Check-ins
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#8B5E34]/10 text-[#8B5E34]">
              <Flame className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-2xl font-bold text-[#33281E] tabular-nums">
            {resolvedTotalCheckins} Visits
          </p>
          <p className="mt-1 text-xs text-[#5C4D40]">Lifetime check-ins</p>
        </div>

        <div className="rounded-2xl border border-[#E5D9C5] bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#5C4D40]">
              Coach &amp; Time Slot
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-800">
              <UserCheck className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-3 font-display text-base font-bold text-[#33281E] truncate">
            {member.assignedTrainer?.user?.name || "Gym Floor Trainer"}
          </p>
          <p className="mt-1 text-xs text-[#8B5E34] font-medium truncate">
            {member.timeSlot ? member.timeSlot : "All Day / Flexible"}
          </p>
        </div>
      </div>

      {/* 3. Daily Progress & Body Metrics Tracker */}
      <DailyProgressTracker records={progressList} />

      {/* 4. Workout & Diet Programs Section */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Workout Plan Card */}
        <div id="workout-plan" className="scroll-mt-20 flex flex-col rounded-2xl border border-[#E5D9C5] bg-white p-6 md:p-8">
          <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-800 border border-amber-200">
                <Dumbbell className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#33281E]">
                  {currentWorkout ? currentWorkout.name : "My Workout Routine"}
                </h3>
                <p className="text-xs text-[#5C4D40]">
                  Custom training split tailored for you
                </p>
              </div>
            </div>
            {currentWorkout?.exercises && (
              <Badge variant="default">{currentWorkout.exercises.length} Exercises</Badge>
            )}
          </div>

          <div className="mt-6 flex-1 space-y-3">
            {currentWorkout?.exercises && currentWorkout.exercises.length > 0 ? (
              <WorkoutSessionCard exercises={currentWorkout.exercises} />
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5D9C5] py-12 text-center bg-[#F9F8F6]">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-[#E5D9C5] text-[#5C4D40] mb-2">
                  <Dumbbell className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-[#33281E]">No active workout split</p>
                <p className="text-xs text-[#5C4D40] max-w-xs mt-1">
                  Your trainer or gym floor coach will assign a customized workout program
                  for your goals.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Diet & Nutrition Plan Card */}
        <div id="diet-plan" className="scroll-mt-20 flex flex-col rounded-2xl border border-[#E5D9C5] bg-white p-6 md:p-8">
          <div className="flex items-center justify-between border-b border-[#E5D9C5] pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200">
                <Salad className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-[#33281E]">
                  {currentDiet ? currentDiet.name : "My Nutrition Plan"}
                </h3>
                <p className="text-xs text-[#5C4D40]">Daily meal schedule and intake goals</p>
              </div>
            </div>
            {currentDiet?.totalCalories && (
              <Badge variant="warning">{currentDiet.totalCalories} kcal/day</Badge>
            )}
          </div>

          <div className="mt-6 flex-1 space-y-3">
            {currentDiet?.meals && currentDiet.meals.length > 0 ? (
              currentDiet.meals.map((meal) => (
                <div
                  key={meal.id}
                  className="rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] p-3.5 space-y-1.5 transition hover:bg-[#F3EFEA]"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                      {meal.mealType}
                    </span>
                    {meal.time && (
                      <span className="text-xs font-mono text-[#5C4D40]">
                        {meal.time}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-semibold text-[#33281E]">{meal.foodItems}</p>
                  {meal.calories && (
                    <p className="text-xs text-[#5C4D40]">Approx {meal.calories} kcal</p>
                  )}
                </div>
              ))
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#E5D9C5] py-12 text-center bg-[#F9F8F6]">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white border border-[#E5D9C5] text-[#5C4D40] mb-2">
                  <Salad className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-[#33281E]">No active diet plan</p>
                <p className="text-xs text-[#5C4D40] max-w-xs mt-1">
                  Ask your trainer for a customized macro-balanced meal schedule.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. Check-in History & Payment Receipts */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Attendance History */}
        <div id="attendance-history" className="scroll-mt-20 rounded-2xl border border-[#E5D9C5] bg-white p-6 md:p-8">
          <h3 className="font-display text-lg font-bold text-[#33281E] border-b border-[#E5D9C5] pb-4">
            Recent Check-in Logs
          </h3>

          <div className="mt-4 space-y-2.5">
            {attendanceList.length > 0 ? (
              attendanceList.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-4 w-4 text-emerald-700" />
                    <div>
                      <p className="font-semibold text-[#33281E]">
                        {formatDate(att.date, "long")}
                      </p>
                      <p className="text-[11px] text-[#5C4D40]">
                        Check-in at {att.checkIn ? new Date(att.checkIn).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Recently"}
                      </p>
                    </div>
                  </div>
                  <Badge variant="secondary" className="font-mono text-[10px]">
                    {att.method}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-[#5C4D40]">
                No check-in records logged yet. Use your QR pass to check in.
              </p>
            )}
          </div>
        </div>

        {/* Payment History */}
        <div id="payments" className="scroll-mt-20 rounded-2xl border border-[#E5D9C5] bg-white p-6 md:p-8">
          <h3 className="font-display text-lg font-bold text-[#33281E] border-b border-[#E5D9C5] pb-4">
            Membership Payments &amp; Receipts
          </h3>

          <div className="mt-4 space-y-2.5">
            {paymentsList.length > 0 ? (
              paymentsList.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-xl border border-[#E5D9C5] bg-[#F9F8F6] px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <Receipt className="h-4 w-4 text-[#8B5E34]" />
                    <div>
                      <p className="font-semibold text-[#33281E] tabular-nums">
                        {formatCurrency(p.totalAmount)}
                      </p>
                      <p className="text-[11px] text-[#5C4D40]">
                        Paid via {p.method} · {formatDate(p.createdAt)}
                      </p>
                    </div>
                  </div>
                  <Badge variant={p.status === "PAID" ? "success" : "warning"}>
                    {p.status}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-[#5C4D40]">
                No past transactions recorded.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Member Referral Loop */}
      <ReferralShareCard
        gymCode={member.gym?.gymCode || "XYRO"}
        gymName={member.gym?.name || "your gym"}
        memberId={member.memberId}
      />
    </div>
  );
}
