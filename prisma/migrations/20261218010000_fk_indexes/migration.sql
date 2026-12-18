-- Add covering indexes on foreign key columns flagged by Supabase performance advisor
-- and ensure rate_limit_records.id has a Postgres UUID default for raw inserts.
ALTER TABLE "rate_limit_records" ALTER COLUMN "id" SET DEFAULT gen_random_uuid()::text;

CREATE INDEX IF NOT EXISTS "accounts_userId_idx" ON "accounts"("userId");
CREATE INDEX IF NOT EXISTS "sessions_userId_idx" ON "sessions"("userId");
CREATE INDEX IF NOT EXISTS "gym_staff_userId_idx" ON "gym_staff"("userId");
CREATE INDEX IF NOT EXISTS "members_trainerId_idx" ON "members"("trainerId");
CREATE INDEX IF NOT EXISTS "memberships_planId_idx" ON "memberships"("planId");
CREATE INDEX IF NOT EXISTS "payments_membershipId_idx" ON "payments"("membershipId");
CREATE INDEX IF NOT EXISTS "workout_plans_trainerId_idx" ON "workout_plans"("trainerId");
CREATE INDEX IF NOT EXISTS "diet_plans_trainerId_idx" ON "diet_plans"("trainerId");
CREATE INDEX IF NOT EXISTS "gym_classes_trainerId_idx" ON "gym_classes"("trainerId");
CREATE INDEX IF NOT EXISTS "support_tickets_userId_idx" ON "support_tickets"("userId");
