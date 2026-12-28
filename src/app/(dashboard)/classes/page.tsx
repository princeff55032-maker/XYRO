import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { getGymSubscription } from "@/lib/subscriptions";
import { PlanUpgradeGate } from "@/components/dashboard/plan-upgrade-gate";
import { ClassesClient } from "./classes-client";
import type { Prisma } from "@prisma/client";

type ClassRow = Prisma.GymClassGetPayload<{
  include: {
    trainer: { select: { user: { select: { name: true } } } };
    _count: { select: { bookings: true } };
  };
}>;
type TrainerRow = Prisma.TrainerGetPayload<{
  include: { user: { select: { name: true } } };
}>;

export const metadata = { title: "Classes & Schedule" };

export default async function ClassesPage() {
  const session = await requirePagePermission("classes.manage");
  const gymId = session.user.gymId!;

  const { config } = await getGymSubscription(gymId);

  // Feature gate check for Group Classes (Requires Pro / Business tier)
  if (!config.features.group_classes) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#33281E]">Classes</h1>
          <p className="mt-1 text-xs text-[#5C4D40]">
            Publish weekly class schedules, assign coaches, and cap room capacity.
          </p>
        </div>

        <PlanUpgradeGate
          featureName="Group Classes"
          requiredTier="Pro"
          requiredPrice="₹3,499/mo"
          description="Organize your weekly HIIT, Yoga, and Spin schedule with clear time slots, coach assignments, and capacity limits."
          highlights={[
            "Weekly class schedules with start & end times",
            "Coach assignments per session",
            "Capacity caps to prevent overcrowding",
            "Booking count tracking per class",
          ]}
        />
      </div>
    );
  }

  let classes: ClassRow[] = [];
  let trainers: TrainerRow[] = [];

  try {
    const results = await Promise.all([
      prisma.gymClass.findMany({
        where: { gymId, isActive: true },
        include: {
          trainer: { select: { user: { select: { name: true } } } },
          _count: { select: { bookings: true } },
        },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      }),
      prisma.trainer.findMany({
        where: { gymId, deletedAt: null, isActive: true },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    classes = results[0];
    trainers = results[1];
  } catch (err) {
    console.error("[ClassesPage Fetch Error]:", err);
  }

  const trainerOptions = trainers.map((t) => ({
    id: t.id,
    name: t.user?.name || "Trainer",
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold text-[#33281E]">Group Classes &amp; Schedule</h1>
        <p className="mt-1.5 text-sm text-[#6B5B4D]">
          Manage fitness sessions, timetable slots, coach assignments, and member bookings.
        </p>
      </div>

      <ClassesClient classes={classes} trainers={trainerOptions} />
    </div>
  );
}
