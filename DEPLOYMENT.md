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

---

## 2. Apply the Database Schema

The migration history is in `prisma/migrations`. Apply it with your production
`DATABASE_URL`:

```bash
DATABASE_URL="your-production-url" npx prisma migrate deploy
```

If the database already has the tables from an earlier `prisma db push`, mark the baseline
once instead, then use `migrate deploy` for later changes:

```bash
DATABASE_URL="your-production-url" npx prisma migrate resolve --applied 20261212000000_init
```

Local development continues to use `npm run db:push`.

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
| `NEXTAUTH_URL` | Same as `AUTH_URL` |
| `NEXT_PUBLIC_APP_URL` | Same as `AUTH_URL` |
| `PAYMENT_WEBHOOK_SECRET` | Secret used to verify payment webhook signatures |
| `CRON_SECRET` | Bearer token for `/api/cron/reminders` |
| `ERROR_MONITORING_WEBHOOK_URL` | Optional JSON error-report endpoint |

### Optional (enable when ready):

| Variable | Value |
|----------|-------|
| `GOOGLE_CLIENT_ID` | From Google Cloud Console |
| `GOOGLE_CLIENT_SECRET` | From Google Cloud Console |
| `EMAIL_PROVIDER` | `resend` or `smtp` |
| `RESEND_API_KEY` | From [resend.com](https://resend.com) |
| `EMAIL_FROM` | `noreply@yourdomain.com` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | SMTP delivery |
| `RAZORPAY_KEY_ID` | From Razorpay Dashboard (test or live key) |
| `RAZORPAY_KEY_SECRET` | From Razorpay Dashboard |

Member self-renewal stays in the pending state until both Razorpay keys are
set. With the keys set, the member action asks Razorpay for an order and opens
the Razorpay checkout. `PAYMENT_WEBHOOK_SECRET` must match the Razorpay webhook
secret, because the webhook is the only path that activates a plan.

The Content-Security-Policy in `next.config.ts` allows `checkout.razorpay.com`
for the script, `api.razorpay.com` and `lumberjack.razorpay.com` for network
calls, and `api.razorpay.com` for frames. Update these values if you change
payment provider.

### Not wired in the UI

These features exist in the database and in the API, but have no screen:
WhatsApp automations, equipment tracking and expenses. Do not promise them in
sales material until a screen exists.

### Audit log retention

Audit records are append-only and never edited by the app. Keep them for at
least 12 months. A monthly Vercel cron calls `/api/cron/retention` on the first
day of each month at 04:00 UTC. It sends `CRON_SECRET` as a bearer token and
deletes rows older than 12 months. The composite indexes on `(gymId, createdAt)`
and `(userId, createdAt)` keep the screens fast.

You can also run the same delete by hand:

```sql
DELETE FROM "AuditLog" WHERE "createdAt" < NOW() - INTERVAL '12 months';
```

### Migrations

If a database was first created with `prisma db push`, `prisma migrate deploy`
fails with P3005. Baseline the existing schema once:
`npx prisma migrate resolve --applied 20261212000000_init`, then deploy the
newer migrations.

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
4. Update `AUTH_URL`, `NEXTAUTH_URL`, and `NEXT_PUBLIC_APP_URL` to use your domain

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
- **Auth redirects to wrong URL**: Ensure `AUTH_URL` and `NEXTAUTH_URL` match your actual domain (including `https://`)
- **Google OAuth not working**: Set up OAuth consent screen + credentials at [console.cloud.google.com](https://console.cloud.google.com/apis/credentials), add your domain as an authorized redirect URI
- **Database connection timeout**: If using Neon, ensure `?sslmode=require` is in the connection string
