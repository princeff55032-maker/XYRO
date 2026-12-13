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

  // Keep the host the user came in on. AUTH_URL can point somewhere else
  // (for example localhost:3000 during a local check).
  const host = req.headers.get("host") || req.nextUrl.host;
  const proto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    req.nextUrl.protocol.replace(":", "");
  return NextResponse.redirect(new URL(decision.location, `${proto}://${host}`));
});

export const config = {
  // Skip API routes (they check auth themselves), Next internals and files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
