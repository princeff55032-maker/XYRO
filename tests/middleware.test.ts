import { describe, expect, it } from "vitest";
import { decideRouteAccess, isPublicPath } from "@/lib/route-guard";

describe("route guard", () => {
  it("lets anonymous users read public pages", () => {
    for (const path of ["/", "/login", "/privacy", "/terms", "/trial", "/register"]) {
      expect(isPublicPath(path)).toBe(true);
      expect(decideRouteAccess(path, null)).toEqual({ action: "allow" });
    }
  });

  it("sends an anonymous visitor on a protected page to login", () => {
    expect(decideRouteAccess("/admin", null)).toEqual({
      action: "redirect",
      location: "/login?callbackUrl=%2Fadmin",
    });
    expect(decideRouteAccess("/member/plan", null)).toEqual({
      action: "redirect",
      location: "/login?callbackUrl=%2Fmember%2Fplan",
    });
    expect(decideRouteAccess("/dashboard/members", null)).toEqual({
      action: "redirect",
      location: "/login?callbackUrl=%2Fdashboard%2Fmembers",
    });
  });

  it("sends a user with the wrong role to their own home", () => {
    expect(decideRouteAccess("/admin", "GYM_OWNER")).toEqual({
      action: "redirect",
      location: "/dashboard",
    });
    expect(decideRouteAccess("/admin", "RECEPTIONIST")).toEqual({
      action: "redirect",
      location: "/dashboard",
    });
    expect(decideRouteAccess("/member", "GYM_OWNER")).toEqual({
      action: "redirect",
      location: "/dashboard",
    });
    expect(decideRouteAccess("/dashboard", "CUSTOMER")).toEqual({
      action: "redirect",
      location: "/member",
    });
    expect(decideRouteAccess("/trainer", "RECEPTIONIST")).toEqual({
      action: "redirect",
      location: "/dashboard",
    });
  });

  it("lets a user with the right role through", () => {
    expect(decideRouteAccess("/admin", "SUPER_ADMIN")).toEqual({ action: "allow" });
    expect(decideRouteAccess("/dashboard/members", "GYM_OWNER")).toEqual({
      action: "allow",
    });
    expect(decideRouteAccess("/dashboard/members", "RECEPTIONIST")).toEqual({
      action: "allow",
    });
    expect(decideRouteAccess("/trainer", "TRAINER")).toEqual({ action: "allow" });
    expect(decideRouteAccess("/member", "CUSTOMER")).toEqual({ action: "allow" });
  });

  it("does not trap a page that has no policy", () => {
    expect(decideRouteAccess("/change-password", "GYM_OWNER")).toEqual({
      action: "allow",
    });
  });

  it("protects top-level dashboard workspace routes from anonymous and customer access", () => {
    for (const path of [
      "/members",
      "/payments",
      "/plans",
      "/leads",
      "/classes",
      "/expenses",
      "/equipment",
      "/kiosk",
      "/trainers",
      "/workouts",
      "/attendance",
      "/settings",
      "/support",
    ]) {
      expect(decideRouteAccess(path, null)).toEqual({
        action: "redirect",
        location: `/login?callbackUrl=${encodeURIComponent(path)}`,
      });
      expect(decideRouteAccess(path, "CUSTOMER")).toEqual({
        action: "redirect",
        location: "/member",
      });
      expect(decideRouteAccess(path, "GYM_OWNER")).toEqual({ action: "allow" });
    }
  });

  it("ignores a trailing slash", () => {
    expect(decideRouteAccess("/admin/", "GYM_OWNER")).toEqual({
      action: "redirect",
      location: "/dashboard",
    });
  });
});
