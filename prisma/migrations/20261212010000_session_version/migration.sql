-- Track a session version per user. A password change bumps it, which
-- invalidates every session token issued before the change.
ALTER TABLE "users" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
