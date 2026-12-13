import { jwtVerify, SignJWT } from "jose";
import { getAuthSecret } from "@/lib/env";
import prisma from "@/lib/db";

const ISSUER = "xyro-mobile";
const AUDIENCE = "xyro-member";

function secretKey() {
  return new TextEncoder().encode(getAuthSecret());
}

export async function createMobileAccessToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId, scope: "member" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime("1h")
    .sign(secretKey());
}

export async function verifyMobileAccessToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), {
      issuer: ISSUER,
      audience: AUDIENCE,
    });

    return payload.scope === "member" && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function getMobileUserId(request: Request): Promise<string | null> {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return null;

  const userId = await verifyMobileAccessToken(authorization.slice("Bearer ".length).trim());
  if (!userId) return null;

  // Revocation check: the account must still be active on every request.
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      status: true,
      deletedAt: true,
      member: { select: { isActive: true, deletedAt: true } },
    },
  });

  if (!user || user.status !== "ACTIVE" || user.deletedAt) return null;
  if (user.member && (!user.member.isActive || user.member.deletedAt)) return null;

  return userId;
}
