import type { UserRole } from "@prisma/client";

/**
 * Central route policy for the whole app.
 *
 * The proxy applies the policy before a page renders. Layouts keep their own
 * role checks as the second layer, so a missed matcher is not an open door.
 */

export type GuardRole = UserRole;

export type AccessDecision =
  | { action: "allow" }
  | { action: "redirect"; location: string };

type Policy = {
  /** URL prefix that the policy covers. */
  prefix: string;
  /** Roles that may open the area. SUPER_ADMIN is listed where it applies. */
  roles: readonly GuardRole[];
};

export const WORKSPACE_ROLES: readonly GuardRole[] = [
  "SUPER_ADMIN",
  "GYM_OWNER",
  "GYM_ADMIN",
  "TRAINER",
  "RECEPTIONIST",
];

export const ROUTE_POLICIES: readonly Policy[] = [
  { prefix: "/admin", roles: ["SUPER_ADMIN"] },
  { prefix: "/dashboard", roles: WORKSPACE_ROLES },
  { prefix: "/members", roles: WORKSPACE_ROLES },
  { prefix: "/payments", roles: WORKSPACE_ROLES },
  { prefix: "/plans", roles: WORKSPACE_ROLES },
  { prefix: "/leads", roles: WORKSPACE_ROLES },
  { prefix: "/classes", roles: WORKSPACE_ROLES },
  { prefix: "/expenses", roles: WORKSPACE_ROLES },
  { prefix: "/equipment", roles: WORKSPACE_ROLES },
  { prefix: "/kiosk", roles: WORKSPACE_ROLES },
  { prefix: "/trainers", roles: WORKSPACE_ROLES },
  { prefix: "/workouts", roles: WORKSPACE_ROLES },
  { prefix: "/attendance", roles: WORKSPACE_ROLES },
  { prefix: "/settings", roles: WORKSPACE_ROLES },
  { prefix: "/support", roles: WORKSPACE_ROLES },
  { prefix: "/trainer", roles: ["SUPER_ADMIN", "TRAINER"] },
  { prefix: "/member", roles: ["CUSTOMER"] },
];

/** Pages that anyone can open, signed in or not. */
export const PUBLIC_PATHS: readonly string[] = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/verify-email",
  "/verify-otp",
  "/trial",
  "/gym",
  "/download",
  "/status",
  "/privacy",
  "/terms",
  "/reset-password",
];

/** Where each role belongs when it opens a page it may not use. */
const HOME_FOR_ROLE: Record<GuardRole, string> = {
  SUPER_ADMIN: "/admin",
  GYM_OWNER: "/dashboard",
  GYM_ADMIN: "/dashboard",
  RECEPTIONIST: "/dashboard",
  TRAINER: "/trainer",
  CUSTOMER: "/member",
};

function normalizePath(pathname: string): string {
  if (!pathname) return "/";
  const withoutQuery = pathname.split("?")[0].split("#")[0];
  if (withoutQuery.length > 1 && withoutQuery.endsWith("/")) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery || "/";
}

function matchesPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function isPublicPath(pathname: string): boolean {
  const path = normalizePath(pathname);
  return PUBLIC_PATHS.some((publicPath) =>
    publicPath === "/" ? path === "/" : matchesPrefix(path, publicPath)
  );
}

export function findPolicy(pathname: string): Policy | null {
  const path = normalizePath(pathname);
  return ROUTE_POLICIES.find((policy) => matchesPrefix(path, policy.prefix)) ?? null;
}

export function homeForRole(role: GuardRole | null): string {
  return role ? HOME_FOR_ROLE[role] ?? "/dashboard" : "/login";
}

export function loginRedirect(pathname: string): string {
  return `/login?callbackUrl=${encodeURIComponent(normalizePath(pathname))}`;
}

/**
 * Decide what the proxy does for one request.
 * No role means no session. A wrong role goes to that role's own home page.
 */
export function decideRouteAccess(
  pathname: string,
  role: GuardRole | null
): AccessDecision {
  if (isPublicPath(pathname)) return { action: "allow" };

  const policy = findPolicy(pathname);
  if (!policy) return { action: "allow" };

  if (!role) {
    return { action: "redirect", location: loginRedirect(pathname) };
  }

  if (policy.roles.includes(role)) return { action: "allow" };

  return { action: "redirect", location: homeForRole(role) };
}
