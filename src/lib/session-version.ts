/**
 * A session token carries the user's sessionVersion at sign-in time.
 * The password change and reset paths increment the database value, so every
 * older token fails this check.
 */
export function isSessionVersionStale(
  tokenVersion: number | undefined,
  databaseVersion: number
): boolean {
  // A token without a version is an old token. Treat it as stale.
  if (typeof tokenVersion !== "number") return true;
  return tokenVersion !== databaseVersion;
}
