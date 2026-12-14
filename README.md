# XYRO

Gym management platform for a single facility: members, memberships, plans, payments and
invoices, thermal 80mm receipts, attendance & QR check-in kiosk, leads, trainers, classes,
workouts, diets, expenses, equipment maintenance, WhatsApp reminders, support desk, and
gym settings. Built with Next.js 16 (App Router), Prisma 7, PostgreSQL and Auth.js.

## Scope

- One gym per owner account. There is no branch switching.
- Includes Windows desktop wrapper (`src-tauri/`) and standalone Capacitor Member app (`mobile-app/`).
- Member and trainer accounts sign in to their own portal; staff use role-based permissions.

## Local setup

```bash
cp .env.example .env        # fill in the required values
npm install
npm run db:start            # embedded PostgreSQL on 127.0.0.1:5432
npm run db:push             # create the schema
npm run db:seed             # owner, gym, settings and one plan from SEED_* env vars
npm run dev
```

Open http://localhost:3000.

Required environment variables: `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`.
See `.env.example` for email, payments, cron, seeding, monitoring and OAuth options.

## Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Development server |
| `npm run build` | `prisma generate` and production build |
| `npm run start` | Serve the production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run db:start` / `db:stop` | Local embedded PostgreSQL |
| `npm run db:push` | Push the Prisma schema to the database |
| `npm run db:seed` | Seed an owner, gym, settings and plan |
| `npm run audit:production` | Production dependency audit |

## Tests

Unit tests live in `tests/` and cover the permission matrix, OTP logging and 2FA tokens,
the rate limiter fallback, payment webhook auth and idempotency, and invoice number
uniqueness. They need no database:

```bash
npm test
```

CI (`.github/workflows/ci.yml`) runs install, `prisma generate`, typecheck, lint, tests and
build on every push and pull request.

## Database changes

- Local development: edit `prisma/schema.prisma`, then `npm run db:push`.
- Deployed databases: use the migration history in `prisma/migrations` with
  `npx prisma migrate deploy`. For a database created earlier with `db push`, mark the
  baseline once with `npx prisma migrate resolve --applied 20261212000000_init`.

## Scheduled reminders & expiry sweep

`GET /api/cron/reminders` transitions overdue `ACTIVE` memberships to `EXPIRED` (and suspends
members when `autoSuspendOnExpiry` is enabled), closes stale pending online payments, and sends
expiry reminders via email and active WhatsApp configurations for enabled windows (30, 15, 7, 3
and 1 days). It requires `CRON_SECRET` as `Authorization: Bearer <secret>` or `x-cron-secret`.
On Vercel, `vercel.json` schedules it daily at 03:00 UTC and Vercel sends the `CRON_SECRET`
bearer token automatically.

## Health and monitoring

- `GET /api/health` checks the database and returns 200 or 503 as JSON.
- Client errors are reported to `/api/monitoring/report`, logged on the server, and posted
  to `ERROR_MONITORING_WEBHOOK_URL` when it is set.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for Vercel and hosted PostgreSQL steps.
