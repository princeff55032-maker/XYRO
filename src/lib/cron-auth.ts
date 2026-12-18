import crypto from "crypto";

function safeEqualString(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Verifies a scheduled Vercel cron / internal job request against CRON_SECRET
 * using constant-time digest comparison on either Authorization Bearer or x-cron-secret.
 */
export function verifyCronRequest(request: Request, secret: string): boolean {
  if (!secret) return false;

  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token && safeEqualString(token, secret)) return true;
  }

  const customHeader = request.headers.get("x-cron-secret")?.trim();
  if (customHeader && safeEqualString(customHeader, secret)) return true;

  return false;
}
