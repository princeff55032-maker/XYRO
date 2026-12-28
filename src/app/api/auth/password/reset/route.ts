import { NextResponse } from "next/server";
import crypto from "crypto";
import prisma from "@/lib/db";
import bcrypt from "bcryptjs";
import { getClientIp, checkRateLimit } from "@/lib/ratelimit";
import { passwordSchema } from "@/lib/validations";
import { logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const { token, password } = body;
  if (!token || !password) {
    return NextResponse.json({ ok: false, error: "Token and new password are required" }, { status: 400 });
  }

  // Rate limit: 5 attempts per 15 minutes per IP (prevents token brute-forcing)
  const ip = await getClientIp();
  const rl = await checkRateLimit(`pwd-reset:${ip}`, 5, 15 * 60);

  if (!rl.success) {
    const waitMinutes = Math.max(1, Math.ceil(rl.retryAfterSeconds / 60));
    return NextResponse.json(
      {
        ok: false,
        error: `Too many password reset attempts. Please request a new link and try again in ${waitMinutes} minute${waitMinutes === 1 ? "" : "s"}.`,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rl.retryAfterSeconds),
          "X-RateLimit-Limit": String(rl.limit),
          "X-RateLimit-Remaining": "0",
          "X-RateLimit-Reset": String(rl.reset),
        },
      }
    );
  }

  // 1. Compute SHA-256 hash of incoming token for database lookup
  const cleanToken = typeof token === "string" ? token.trim() : "";
  const hashedToken = crypto.createHash("sha256").update(cleanToken).digest("hex");

  const user = await prisma.user.findFirst({
    where: { resetToken: hashedToken },
  });

  if (!user || user.deletedAt || user.status === "SUSPENDED" || user.status === "DEACTIVATED") {
    return NextResponse.json({ ok: false, error: "Reset token is invalid or account is deactivated" }, { status: 400 });
  }

  if (!user.resetTokenExpires || user.resetTokenExpires < new Date()) {
    return NextResponse.json({ ok: false, error: "Reset token is invalid or has expired" }, { status: 400 });
  }

  // 2. Enforce production password complexity policy
  const parsedPassword = passwordSchema.safeParse(password);
  if (!parsedPassword.success) {
    return NextResponse.json({ ok: false, error: parsedPassword.error.issues[0]?.message || "Password does not meet complexity requirements" }, { status: 400 });
  }

  // 3. Hash new password and atomically invalidate reset token (single-use lifecycle)
  const hashed = await bcrypt.hash(password, 10);
  const updated = await prisma.user.updateMany({
    where: {
      id: user.id,
      resetToken: hashedToken,
      resetTokenExpires: { gt: new Date() },
      deletedAt: null,
    },
    data: {
      password: hashed,
      // End sessions that were issued before the reset.
      sessionVersion: { increment: 1 },
      resetToken: null,
      resetTokenExpires: null,
      forcePasswordChange: false,
      loginAttempts: 0,
      lockedUntil: null,
    },
  });

  if (updated.count === 0) {
    return NextResponse.json({ ok: false, error: "Reset token has already been used or expired" }, { status: 400 });
  }

  await logAuditEvent({
    userId: user.id,
    action: "PASSWORD_RESET_COMPLETED",
    resource: "user",
    resourceId: user.id,
  });

  return NextResponse.json({ ok: true, message: "Password reset successful" });
}
