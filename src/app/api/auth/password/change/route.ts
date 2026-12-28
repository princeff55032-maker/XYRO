import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import bcrypt from "bcryptjs";
import { auth } from "@/lib/auth";
import { getClientIp, checkRateLimit, resetRateLimit } from "@/lib/ratelimit";
import { passwordSchema } from "@/lib/validations";
import { logAuditEvent } from "@/lib/audit";

export async function POST(req: Request) {
  // 1. Enforce server-side session authentication
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized: Active session required" },
      { status: 401 }
    );
  }

  // 2. Slow down password guessing on the current password.
  const ip = await getClientIp();
  const rateLimitKey = `pwd-change:${session.user.id}:${ip}`;
  const rl = await checkRateLimit(rateLimitKey, 5, 15 * 60);
  if (!rl.success) {
    const waitMinutes = Math.max(1, Math.ceil(rl.retryAfterSeconds / 60));
    return NextResponse.json(
      {
        ok: false,
        error: `Too many password change attempts. Please try again in ${waitMinutes} minute${waitMinutes === 1 ? "" : "s"}.`,
      },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const body = await req.json().catch(() => ({}));
  const { currentPassword, newPassword } = body;

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { ok: false, error: "Current password and new password are required" },
      { status: 400 }
    );
  }

  const parsedPassword = passwordSchema.safeParse(newPassword);
  if (!parsedPassword.success) {
    return NextResponse.json(
      { ok: false, error: parsedPassword.error.issues[0]?.message || "New password does not meet complexity requirements" },
      { status: 400 }
    );
  }

  // 2. Re-verify user identity and account status directly from database
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
  });

  if (!user || user.deletedAt || user.status !== "ACTIVE" || !user.password) {
    return NextResponse.json(
      { ok: false, error: "User account is invalid or deactivated" },
      { status: 403 }
    );
  }

  // 3. Verify current password
  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    return NextResponse.json(
      { ok: false, error: "Invalid current password" },
      { status: 400 }
    );
  }

  // 4. Hash new password and update
  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: hashedPassword,
      // End every session token that was issued before this change.
      sessionVersion: { increment: 1 },
      forcePasswordChange: false,
      resetToken: null,
      resetTokenExpires: null,
    },
  });

  await resetRateLimit(rateLimitKey);

  await logAuditEvent({
    userId: user.id,
    action: "PASSWORD_CHANGED",
    resource: "user",
    resourceId: user.id,
  });

  return NextResponse.json({ ok: true, message: "Password updated successfully" });
}
