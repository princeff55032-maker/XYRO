import "server-only";
import crypto from "crypto";
import prisma from "@/lib/db";
import { sendAppEmail } from "@/lib/email";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Generates a random password that is never shown to anyone.
 * New accounts can only be used after the owner sets a password from the invite link.
 */
export function generateRandomPassword(): string {
  return crypto.randomBytes(32).toString("base64url");
}

/**
 * Creates a single-use password setup token for a user and emails the link.
 * The raw token is never stored or logged. Only its SHA-256 hash is kept.
 */
export async function sendAccountSetupEmail(params: {
  userId: string;
  email: string;
  name: string;
  gymName: string;
}): Promise<{ sent: boolean; error?: string }> {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  try {
    await prisma.user.update({
      where: { id: params.userId },
      data: {
        resetToken: hashedToken,
        resetTokenExpires: expires,
        forcePasswordChange: true,
      },
    });
  } catch (err) {
    console.error("[Account Setup Token Error]:", err);
    return { sent: false, error: "Could not create the password setup token." };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000";
  const link = `${appUrl}/change-password?token=${rawToken}`;

  const safeGymName = escapeHtml(params.gymName);
  const safeName = escapeHtml(params.name);
  const result = await sendAppEmail({
    to: params.email,
    subject: `Set your password for ${params.gymName} on XYRO`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E5D9C5; border-radius: 16px; background-color: #FAF8F5;">
        <h2 style="color: #8B5E34; margin-top: 0;">Welcome to ${safeGymName}</h2>
        <p style="color: #33281E; font-size: 14px; line-height: 1.6;">Hello ${safeName},</p>
        <p style="color: #33281E; font-size: 14px; line-height: 1.6;">Your XYRO account is ready. Set your password to sign in. This link works once and expires in 24 hours.</p>
        <div style="margin: 28px 0; text-align: center;">
          <a href="${link}" style="background-color: #8B5E34; color: #ffffff; padding: 14px 28px; text-decoration: none; border-radius: 12px; font-weight: bold; font-size: 14px; display: inline-block;">Set Your Password</a>
        </div>
        <p style="font-size: 12px; color: #6B5B4D; line-height: 1.5;">If you did not expect this email, you can ignore it.</p>
      </div>
    `,
  });

  if (!result.ok) {
    return { sent: false, error: result.error || "Email delivery failed." };
  }
  return { sent: true };
}
