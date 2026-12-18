import prisma from "@/lib/db";
import type { UserRole } from "@prisma/client";

const USER_PORTAL_INCLUDE = {
  ownedGyms: { select: { id: true, gymCode: true }, take: 1 },
  gymStaff: { select: { gymId: true, gym: { select: { gymCode: true } } }, take: 1 },
  member: { select: { id: true, memberId: true, gymId: true, gym: { select: { gymCode: true } } } },
  trainer: { select: { id: true, gymId: true, gym: { select: { gymCode: true } } } },
} as const;

/**
 * Resolves a user account by email (case-insensitive), Member ID (whitespace-tolerant),
 * or phone number variants, prioritizing active Member records when logging into the Member portal.
 */
export async function findUserForLogin(identifier: string, portalRole?: string) {
  const inputIdentifier = identifier.trim();
  const memberIdentifier = inputIdentifier.replace(/\s+/g, "");
  const normalizedIdentifier = inputIdentifier.toLowerCase();
  const phoneDigits = inputIdentifier.replace(/\D/g, "");
  const phoneCandidates = Array.from(
    new Set([inputIdentifier, phoneDigits, phoneDigits ? `+${phoneDigits}` : ""])
  ).filter(Boolean);
  const role = portalRole?.toUpperCase();

  if (role === "MEMBER") {
    const member = await prisma.member.findFirst({
      where: {
        OR: [
          { memberId: { equals: memberIdentifier, mode: "insensitive" } },
          { user: { email: { equals: normalizedIdentifier, mode: "insensitive" } } },
          { user: { phone: { in: phoneCandidates } } },
        ],
        deletedAt: null,
      },
      select: { userId: true },
    });

    if (!member) return null;
    return prisma.user.findUnique({
      where: { id: member.userId },
      include: USER_PORTAL_INCLUDE,
    });
  }

  if (inputIdentifier.includes("@")) {
    return prisma.user.findFirst({
      where: { email: { equals: normalizedIdentifier, mode: "insensitive" } },
      include: USER_PORTAL_INCLUDE,
    });
  }

  return prisma.user.findFirst({
    where: {
      OR: [
        { member: { memberId: { equals: memberIdentifier, mode: "insensitive" } } },
        { phone: { in: phoneCandidates } },
        { email: { equals: normalizedIdentifier, mode: "insensitive" } },
      ],
    },
    include: USER_PORTAL_INCLUDE,
  });
}

/**
 * Validates that a user's role is permitted to sign into the selected portal tab.
 * Returns an explanatory error message on mismatch, or null if permitted.
 */
export function getPortalRoleMismatchError(userRole: UserRole, portalRole?: string): string | null {
  const role = portalRole?.toUpperCase();

  if (role === "GYM") {
    if (userRole === "CUSTOMER") {
      return "This is a Gym Member account. Please select the 'Gym Member' tab above to log in.";
    }
    if (userRole === "TRAINER") {
      return "This is a Trainer account. Please select the 'Trainer' tab above to log in.";
    }
  } else if (role === "TRAINER") {
    if (userRole !== "TRAINER" && userRole !== "SUPER_ADMIN") {
      return "This is not a Trainer account. Please select the appropriate portal tab above.";
    }
  } else if (role === "MEMBER") {
    if (userRole !== "CUSTOMER" && userRole !== "SUPER_ADMIN") {
      return "This is a staff or admin account. Please select the 'Gym Admin' tab above to log in.";
    }
  }

  return null;
}
