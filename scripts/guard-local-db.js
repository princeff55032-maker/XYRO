// Shared guard for local account scripts.
// These scripts create users and reset passwords, so they must never run
// against a remote or production database by accident.

function isLocalDatabaseUrl(url) {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

function requireLocalDatabase() {
  const url = process.env.DATABASE_URL || '';
  if (!isLocalDatabaseUrl(url)) {
    console.error('======================================================');
    console.error('⛔ REFUSING TO RUN: DATABASE_URL is not a local database.');
    console.error('======================================================');
    console.error('This script can create accounts and change passwords, so it');
    console.error('runs only when DATABASE_URL points to localhost or 127.0.0.1.');
    process.exit(1);
  }
}

module.exports = { isLocalDatabaseUrl, requireLocalDatabase };
