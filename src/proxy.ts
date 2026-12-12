import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { decideRouteAccess } from "@/lib/route-guard";

/**
 * One gate for every protected page.
 * The session cookie is verified here, and the role is checked against the
 * central route policy before the page renders.
 */
export default auth((req) => {
  const decision = decideRouteAccess(
    req.nextUrl.pathname,
    req.auth?.user?.role ?? null
  );

  if (decision.action === "allow") return;

  const target = new URL(decision.location, req.nextUrl.origin);
  return NextResponse.redirect(target);
});

export const config = {
  // Skip API routes (they check auth themselves), Next internals and files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
