import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/ratelimit";
import { reportError } from "@/lib/monitoring";

export const dynamic = "force-dynamic";

/**
 * Receives errors from the client error boundaries.
 * Body: { message: string; digest?: string; path?: string }
 */
export async function POST(request: Request) {
  const ip = await getClientIp();
  const limit = await checkRateLimit(`monitoring:${ip}`, 20, 60);
  if (!limit.success) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  let payload: { message?: unknown; digest?: unknown; path?: unknown; stack?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const message =
    typeof payload.message === "string" ? payload.message.slice(0, 500) : "Unknown client error";
  const digest = typeof payload.digest === "string" ? payload.digest.slice(0, 100) : undefined;
  const path = typeof payload.path === "string" ? payload.path.slice(0, 300) : undefined;
  const stack = typeof payload.stack === "string" ? payload.stack.slice(0, 2000) : undefined;

  const clientError = new Error(message);
  if (stack) {
    clientError.stack = stack;
  }

  await reportError(clientError, { source: "client", digest, path });

  return NextResponse.json({ ok: true }, { status: 202 });
}
