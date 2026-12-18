import "server-only";

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    if (process.env.NEXT_PHASE === "phase-production-build") {
      return `build-only-${name.toLowerCase()}-placeholder`;
    }
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getAuthSecret(): string {
  return required("AUTH_SECRET");
}

export function getDatabaseUrl(): string {
  const configuredUrl = process.env.DATABASE_URL?.trim() || process.env.DIRECT_URL?.trim();
  if (!configuredUrl) {
    return required("DATABASE_URL");
  }

  const cleanUrl = configuredUrl.replace(/^(['"])(.*)\1$/, "$2");
  if (!cleanUrl.includes(".pooler.supabase.com")) {
    return cleanUrl;
  }

  const url = new URL(cleanUrl);
  // Supabase Session pooler (5432) is hard-capped at 15 clients on Nano/Free tier
  // and throws EMAXCONNSESSION under Vercel serverless concurrency. Use Transaction
  // pooler (6543) for runtime app queries.
  if (url.port === "5432" || !url.port) {
    url.port = "6543";
  }
  url.searchParams.delete("pgbouncer");
  return url.toString();
}
