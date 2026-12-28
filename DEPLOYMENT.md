# XYRO — Deployment Guide

Steps to deploy this Next.js + Prisma app to production on **Vercel** with a hosted **PostgreSQL** database.

---

## Prerequisites

- Node.js 22+
- GitHub account (for Vercel/Git integration)
- Vercel account ([vercel.com](https://vercel.com))

---

## 1. Set Up a Hosted PostgreSQL Database

### Option A: Neon (Recommended — generous free tier)

1. Sign up at [neon.tech](https://neon.tech)
2. Create a new project → name it `xyro`
3. Copy the **connection string** — it looks like:
   ```
   postgresql://neondb_owner:xxxxx@ep-xxx.region.aws.neon.tech/neondb?sslmode=require
   ```
4. Save this as your `DATABASE_URL`

### Option B: Supabase

1. Sign up at [supabase.com](https://supabase.com)
2. Create a new project → go to **Settings → Database**
3. Copy the **URI** connection string
4. Save this as your `DATABASE_URL`

For serverless production deployments (Vercel), use the **Transaction Pooler** URL
on **port `6543`** for `DATABASE_URL` (so concurrent Lambdas do not exhaust session
connections), and keep the **Session/Direct** URL on **port `5432`** for `DIRECT_URL`
(used when running Prisma migrations).

---

## 2. Apply the Database Schema

The migration history is in `prisma/migrations`. Apply it with your production
`DATABASE_URL`:

```bash
DATABASE_URL="your-production-url" npx prisma migrate deploy
```

If the database already has the tables from an earlier `prisma db push`, do **not** run
`migrate deploy`. The push already created the current schema. Mark all four migrations
as applied once, so Prisma records them as done:

```bash
export DATABASE_URL="your-production-url"
for m in 20261212000000_init 20261212010000_session_version \
         20261212020000_money_decimal 20261212030000_audit_indexes; do
  npx prisma migrate resolve --applied "$m"
done
```

Use `migrate deploy` only for migrations you add after this point. Do not mark
`20261212000000_init` alone: the init migration is older than the other three, and
the next `migrate deploy` then fails with
`column "sessionVersion" of relation "users" already exists`.

Local development continues to use `npm run db:push`.

### Create the first owner account

Migrations create tables but no users. On a new database, either register at
`/register`, or seed one owner. Registration sends an email code, so email must
work before the first owner can activate an account.

```bash
DATABASE_URL="your-production-url" \
SEED_OWNER_EMAIL="owner@yourdomain.com" \
SEED_OWNER_PASSWORD="a-long-unique-password" \
SEED_OWNER_NAME="Gym Owner" \
SEED_GYM_NAME="Your Gym" \
npm run db:seed
```

`SEED_OWNER_PASSWORD` must have 12 or more characters. The seed creates the owner,
the gym, its settings and one Monthly plan. It does not print the password.

---

## 3. Generate an Auth Secret

```bash
openssl rand -hex 32
```

Copy the output — this becomes your `AUTH_SECRET`.

---

## 4. Deploy to Vercel

1. Push your code to GitHub
2. Go to [vercel.com/new](https://vercel.com/new) → import your repo
3. Set these **Environment Variables** in the Vercel dashboard:

| Variable | Value |
|----------|-------|
| `DATABASE_URL` | Your Neon/Supabase connection string |
| `AUTH_SECRET` | The 32-char hex from step 3 |
| `AUTH_URL` | `https://your-app.vercel.app` (or custom domain) |
| `NEXT_PUBLIC_APP_URL` | Same as `AUTH_URL` |
| `PAYMENT_WEBHOOK_SECRET` | The Razorpay webhook secret (see the Razorpay section) |
| `CRON_SECRET` | Bearer token for `/api/cron/reminders` and `/api/cron/retention` |
| `WHATSAPP_ENCRYPTION_KEY` | Random secret used to AES-256-GCM encrypt saved WhatsApp API keys |
| `QR_SECRET` | Optional dedicated signing secret for dynamic member QR passes (falls back to `AUTH_SECRET`) |
| `NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL` | Optional direct URL for the Windows `.exe` installer |
| `ERROR_MONITORING_WEBHOOK_URL` | Optional JSON error-report endpoint |
| `DIRECT_URL` | Optional. Direct/session Postgres URL (port 5432) for running Prisma migrations. |

NextAuth reads `AUTH_URL`. Do not set `NEXTAUTH_URL`; the app does not read it.

### Optional (enable when ready):

| Variable | Value |
|----------|-------|
| `GOOGLE_CLIENT_ID` | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | From Google Cloud Console |
| `RESEND_API_KEY` | From [resend.com](https://resend.com) |
| `EMAIL_FROM` | `noreply@yourdomain.com` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | SMTP delivery |
| `RAZORPAY_KEY_ID` | From Razorpay Dashboard (test or live key) |
| `RAZORPAY_KEY_SECRET` | From Razorpay Dashboard |
| `GEMINI_API_KEY` | Enables the AI assistant |
| `NEXT_PUBLIC_WINDOWS_DOWNLOAD_URL` | Optional direct `.exe` download URL for XYro - gym os desktop installer |

Email works when `SMTP_USER` and `SMTP_PASS` are set, or when `RESEND_API_KEY`
is set. `EMAIL_PROVIDER` is not read by the code.

### Razorpay setup

1. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` from the Razorpay dashboard.
2. In Razorpay, go to Settings, then Webhooks, and add this endpoint with your
   final domain: `https://your-app.vercel.app/api/webhooks/payment`
3. Select the events `payment.captured`, `payment.failed` and `order.paid`.
4. Copy the webhook secret from Razorpay into `PAYMENT_WEBHOOK_SECRET`.

The webhook is the only path that activates a plan. Member self-renewal stays in
the pending state until both Razorpay keys are set. With the keys set, the member
action asks Razorpay for an order and opens the Razorpay checkout. If the webhook
is missing, the member pays and no plan activates.

The Content-Security-Policy in `next.config.ts` allows `checkout.razorpay.com`
for the script, `api.razorpay.com` and `lumberjack.razorpay.com` for network
calls, and `api.razorpay.com` for frames. Update these values if you change
payment provider.

### Wired operations & billing modules

- **Expenses (`/expenses`)**, **Equipment (`/equipment`)**, **QR Check-In Kiosk (`/kiosk`)**, and **Support Desk (`/support`)** are wired with RBAC permissions.
- **WhatsApp Automation** is configured per gym under **Settings → Automations & Alerts** (Meta Cloud API or Twilio) and dispatched by `/api/cron/reminders`.
- **SaaS Plan Upgrades** (`STARTER` / `PRO`) in **Settings → Plan & License** use `/api/billing/saas-order` and `/api/billing/verify-saas` when Razorpay keys are configured.
- **Desktop & Mobile**: `src-tauri/` builds the Windows `.exe`/`.msi` installer (`XYro - gym os`), and `mobile-app/` provides the Capacitor Android/iOS Member app wrapper.

### Audit log retention

Audit records are append-only and never edited by the app. Keep them for at
least 12 months. A monthly Vercel cron calls `/api/cron/retention` on the first
day of each month at 04:00 UTC. It sends `CRON_SECRET` as a bearer token and
deletes rows older than 12 months. The composite indexes on `(gymId, createdAt)`
and `(userId, createdAt)` keep the screens fast.

You can also run the same delete by hand:

```sql
DELETE FROM "audit_logs" WHERE "createdAt" < NOW() - INTERVAL '12 months';
```

### Migrations

`prisma migrate deploy` fails with P3005 when the database already has tables but
no migration history. Use the baseline commands in step 2. Do not mark only
`20261212000000_init`: the three later migrations then fail on columns and
indexes that already exist.

`AUTH_SECRET` and `DATABASE_URL` are required at runtime. Do not deploy with
development fallback values, and keep all secrets in the hosting provider's
secret manager rather than committing them to the repository.

4. Click **Deploy** — Vercel runs `npm run build` automatically. `vercel.json` schedules
   `/api/cron/reminders` daily at 03:00 UTC and `/api/cron/retention` monthly at
   04:00 UTC on the first day. Vercel sends `CRON_SECRET` as a bearer token.

Before switching production traffic, verify the deployment has:

- A successful `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`
- `GET /api/health` returns 200 with `"database":"up"`
- Working login, password reset, email delivery, payment webhook, and QR access flows
- Automated database backups and a tested restore procedure
- A rollback target (the previous known-good deployment)
- `ERROR_MONITORING_WEBHOOK_URL` set to a collector if you want client errors forwarded
- Alerts for 5xx responses, failed webhooks, authentication failures, and database errors

---

## 5. Custom Domain (Optional)

1. In Vercel → Project Settings → Domains
2. Add your domain (e.g., `xyro.fitness`)
3. Update DNS records as instructed
4. Update `AUTH_URL` and `NEXT_PUBLIC_APP_URL` to use your domain
5. Update the Razorpay webhook URL to the new domain

---

## Quick Local Setup (Development)

```bash
# 1. Copy env
cp .env.example .env
# Edit .env with your values

# 2. Install deps
npm install

# 3. Start embedded local Postgres
npm run db:start

# 4. Apply schema + seed
npm run db:push
npm run db:seed

# 5. Run dev server
npm run dev
```

---

## Troubleshooting

- **Build fails with Prisma errors**: Make sure `DATABASE_URL` is set in Vercel env vars before deploying
- **Auth redirects to wrong URL**: Ensure `AUTH_URL` and `NEXT_PUBLIC_APP_URL` match your actual domain (including `https://`)
- **Google OAuth not working**: Set up OAuth consent screen + credentials at [console.cloud.google.com](https://console.cloud.google.com/apis/credentials), add your domain as an authorized redirect URI
- **Database connection timeout**: If using Neon, ensure `?sslmode=require` is in the connection string
