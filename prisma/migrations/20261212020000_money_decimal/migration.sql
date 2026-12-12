-- Money moves from Float to an exact decimal type.
-- Rounding errors in Float can corrupt invoices, GST and reports.
ALTER TABLE "gym_subscriptions" ALTER COLUMN "price" TYPE DECIMAL(12,2) USING "price"::numeric(12,2);
ALTER TABLE "membership_plans" ALTER COLUMN "price" TYPE DECIMAL(12,2) USING "price"::numeric(12,2);
ALTER TABLE "payments" ALTER COLUMN "amount" TYPE DECIMAL(12,2) USING "amount"::numeric(12,2);
ALTER TABLE "payments" ALTER COLUMN "tax" TYPE DECIMAL(12,2) USING "tax"::numeric(12,2);
ALTER TABLE "payments" ALTER COLUMN "discount" TYPE DECIMAL(12,2) USING "discount"::numeric(12,2);
ALTER TABLE "payments" ALTER COLUMN "totalAmount" TYPE DECIMAL(12,2) USING "totalAmount"::numeric(12,2);
ALTER TABLE "invoices" ALTER COLUMN "subtotal" TYPE DECIMAL(12,2) USING "subtotal"::numeric(12,2);
ALTER TABLE "invoices" ALTER COLUMN "tax" TYPE DECIMAL(12,2) USING "tax"::numeric(12,2);
ALTER TABLE "invoices" ALTER COLUMN "discount" TYPE DECIMAL(12,2) USING "discount"::numeric(12,2);
ALTER TABLE "invoices" ALTER COLUMN "total" TYPE DECIMAL(12,2) USING "total"::numeric(12,2);
