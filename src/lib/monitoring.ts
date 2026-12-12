type ErrorContext = {
  source?: string;
  path?: string;
  digest?: string;
  userId?: string;
  gymId?: string;
};

/**
 * Reports an error to the server log and, when ERROR_MONITORING_WEBHOOK_URL is
 * set, to that endpoint as JSON (Sentry-compatible ingest, Slack webhook, or a
 * custom collector). It never throws, so a failing monitor cannot break a request.
 */
export async function reportError(error: unknown, context: ErrorContext = {}): Promise<void> {
  const err = error instanceof Error ? error : new Error(String(error));
  const event = {
    event: "error",
    message: err.message,
    stack: err.stack,
    digest: context.digest,
    source: context.source ?? "server",
    path: context.path,
    userId: context.userId,
    gymId: context.gymId,
    timestamp: new Date().toISOString(),
  };

  console.error(`[monitoring] ${event.source}: ${event.message}`);

  const url = process.env.ERROR_MONITORING_WEBHOOK_URL?.trim();
  if (!url) return;

  try {
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(event),
      signal: AbortSignal.timeout(3000),
    });
  } catch (reportingError) {
    console.error("[monitoring] Could not deliver error report:", reportingError);
  }
}
