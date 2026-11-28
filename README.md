# Marwen Travel

B2B travel platform for Marwen Travel (Istanbul): a public showcase that sells
only through partner agencies, a **partner space** where agencies book hotels
and experiences against a prepaid balance and receive single-use vouchers, and
a **back office** for Marwen's admins and staff.

- **Production:** https://marwentravel.com (Hostinger, deployed from `main`)
- **Stack:** Next.js 16.2 (App Router), React 19, TypeScript, Prisma 6, MySQL/MariaDB, `next-intl` (en/fr/tr/ar), Tailwind v4, Radix, Cloudinary, Resend/Postmark-ready email.

## Start here

1. [`AGENTS.md`](AGENTS.md) — non-negotiable rules.
2. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — surfaces, roles, modules and invariants.
3. [`DEPLOY.md`](DEPLOY.md) — environments, migrations and the go-live runbook.
4. [`docs/agent-handoff/PROJECT_CONTEXT.md`](docs/agent-handoff/PROJECT_CONTEXT.md) — working conventions.

## Surfaces and roles

| URL | Who | What |
| --- | --- | --- |
| `/{en,fr,tr,ar}/…` | Public | Showcase, "Become a partner" application (`/partners`) |
| `/partner` | `PARTNER` | Catalogue with partner rates, reservations, statement, vouchers, profile |
| `/admin` | `ADMIN`, `STAFF` | Reservations, vouchers, partners, content. Admin-only: money, approvals, booking rules, team, audit |
| `/v/<code>` | Staff (QR target) | Voucher verification → single-use redemption |

## Local setup

Requirements: Node 24, MariaDB installed locally (the project runs its own
instance on port 3307 — it does not touch any other database server).

```bash
npm ci
cp .env.example .env               # then fill ADMIN_* and the two secrets
npm run db:local                   # terminal 1: starts MariaDB (first run creates it)
npx prisma migrate deploy          # create the schema in marwen_dev
npm run db:seed                    # booking rules + the admin from .env
npm run db:import-live -- --yes    # copy the live site's public content (read-only GETs)
npm run db:demo                    # optional: demo partner, reservations, voucher, application
npm run dev                        # http://localhost:3000
```

Sign in: back office at `/admin/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`;
demo partner at `/partner/login` with `achref@demo.marwen.local` / `Partner demo 2027`.
Without `RESEND_API_KEY` no email leaves your machine — open **Admin → Sent
emails** to read them (invitation and password links included).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` | Static checks |
| `npm test` | Unit tests (no database) |
| `npm run test:integration` | Money, voucher, application and team flows against `marwen_test` |
| `npm run db:local` | Start the project-local MariaDB |
| `npm run db:migrate` | Apply migrations to `DATABASE_URL` |
| `npm run db:seed` | Booking rules + first admin (idempotent, never resets a password) |
| `npm run db:admin -- <email> <password> [name]` | Create an admin or reset one's password |
| `npm run db:import-live [-- --yes]` | Copy public content from marwentravel.com into the local DB |
| `npm run db:import-dump -- <file.sql> --yes` | Load a production dump locally and run the migrations on it |
| `npm run db:demo` | Demo data (refuses non-local databases) |
| `npm run images:verify` | Check every image reference resolves |

All scripts that write data refuse to run against a non-local database unless
the script's own docs say otherwise.
