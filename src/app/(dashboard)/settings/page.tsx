import { requirePagePermission } from "@/lib/tenant";
import prisma from "@/lib/db";
import { isRazorpayConfigured } from "@/lib/payments/razorpay";
import { SettingsClient } from "./settings-client";
import type { Prisma } from "@prisma/client";

type GymRow = Prisma.GymGetPayload<{
  include: {
    settings: true;
    subscription: true;
    owner: { select: { id: true; name: true; email: true; phone: true } };
  };
}>;
type StaffRow = Prisma.GymStaffGetPayload<{
  include: {
    user: {
      select: { id: true; name: true; email: true; phone: true; role: true };
    };
  };
}>;
type AuditLogRow = Prisma.AuditLogGetPayload<{
  include: { user: { select: { name: true; email: true; role: true } } };
}>;

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const session = await requirePagePermission("settings.manage");
  const gymId = session.user.gymId!;

  let gym: GymRow | null = null;
  let staff: StaffRow[] = [];
  let totalMembers = 0;
  let totalTrainers = 0;
  let totalPlans = 0;
  let auditLogs: AuditLogRow[] = [];
  let whatsAppConfig: {
    provider: string;
    phoneNumberId: string;
    businessId: string;
    isActive: boolean;
    hasApiKey: boolean;
  } | null = null;
  let whatsAppLogs: Array<{
    id: string;
    recipientPhone: string;
    templateName: string | null;
    status: string;
    createdAt: string;
  }> = [];

  try {
    const results = await Promise.all([
      prisma.gym.findUnique({
        where: { id: gymId },
        include: {
          settings: true,
          subscription: true,
          owner: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
            },
          },
        },
      }),
      prisma.gymStaff.findMany({
        where: { gymId, deletedAt: null },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              role: true,
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      }),
      prisma.member.count({
        where: { gymId, deletedAt: null },
      }),
      prisma.trainer.count({
        where: { gymId, deletedAt: null },
      }),
      prisma.membershipPlan.count({
        where: { gymId, deletedAt: null },
      }),
      prisma.auditLog.findMany({
        where: { gymId },
        include: {
          user: {
            select: {
              name: true,
              email: true,
              role: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      prisma.whatsAppSettings.findUnique({
        where: { gymId },
        select: {
          provider: true,
          phoneNumberId: true,
          businessId: true,
          isActive: true,
          apiKey: true,
        },
      }),
      prisma.whatsAppLog.findMany({
        where: { gymId },
        orderBy: { createdAt: "desc" },
        take: 15,
        select: {
          id: true,
          recipientPhone: true,
          templateName: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    gym = results[0];
    staff = results[1];
    totalMembers = results[2];
    totalTrainers = results[3];
    totalPlans = results[4];
    auditLogs = results[5];
    if (results[6]) {
      whatsAppConfig = {
        provider: results[6].provider || "meta",
        phoneNumberId: results[6].phoneNumberId || "",
        businessId: results[6].businessId || "",
        isActive: results[6].isActive,
        hasApiKey: Boolean(results[6].apiKey),
      };
    }
    whatsAppLogs = results[7].map((l) => ({
      id: l.id,
      recipientPhone: l.recipientPhone,
      templateName: l.templateName,
      status: l.status,
      createdAt: l.createdAt.toISOString(),
    }));
  } catch (err) {
    console.error("[SettingsPage Fetch Error]:", err);
  }

  if (!gym) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-3xl border border-[#E5D9C5] bg-white py-20 text-center shadow-[0_4px_20px_rgba(51,40,30,0.03)]">
        <p className="font-display text-lg font-bold text-[#33281E]">
          Workspace not found
        </p>
        <p className="max-w-sm text-xs text-[#6B5B4D]">
          Your current gym profile could not be retrieved. Please try logging in again.
        </p>
      </div>
    );
  }

  const { settings, subscription, ...plainGym } = gym;

  return (
    <SettingsClient
      gym={plainGym}
      settings={settings}
      subscription={
        subscription ? { ...subscription, price: Number(subscription.price) } : null
      }
      staff={staff}
      auditLogs={auditLogs}
      whatsAppConfig={whatsAppConfig}
      whatsAppLogs={whatsAppLogs}
      razorpayReady={isRazorpayConfigured()}
      stats={{
        totalMembers,
        totalTrainers,
        totalPlans,
      }}
    />
  );
}
