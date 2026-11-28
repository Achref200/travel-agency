# Deployment (Hostinger)

Production runs on **Hostinger web hosting** (Node.js app). Pushing to `main`
deploys straight to `marwentravel.com`. Work therefore flows:

```
feature branch → pull request (CI green) → staging → verify on pre-prod → main
```

## Hostinger facts this app is built around

| Fact | Consequence |
| --- | --- |
| Databases: **MySQL/MariaDB only** on web/cloud plans (PostgreSQL needs a VPS) | Prisma `mysql` provider. CI tests on MariaDB 10.11. |
| **No persistent disk** | Images in Cloudinary; voucher PDFs rendered on demand; nothing written to disk. |
| **No `DATABASE_URL` at build time** | Pages render dynamically; CI builds without a database to prove it. |
| **Low MySQL connection cap** | One Prisma client, `connection_limit=5`; short transactions (`TX_OPTIONS`). |
| **Linux, case-sensitive table names** | Migrations must keep `PascalCase` table names (develop with `lower_case_table_names=2`, see `npm run db:local`). |
| **Remote MySQL** can be enabled per database (hPanel → Databases → Remote MySQL) | Migrations are applied from a trusted machine with `prisma migrate deploy`. |
| Business plan: several Node.js apps | Pre-prod = a second app on `staging.marwentravel.com`. |

## Environments

| | Local | Pre-prod | Production |
| --- | --- | --- | --- |
| URL | localhost:3000 | staging.marwentravel.com | marwentravel.com |
| Branch | any | `staging` | `main` |
| Database | `.localdb` (port 3307) | its **own** MySQL database | production MySQL |
| Email | logged only (Admin → Sent emails) | Hostinger SMTP (`auto-reply@`) — test accounts only | Hostinger SMTP (`auto-reply@`) |
| Indexing | — | must be `noindex` + password-protected (hPanel) | indexed |

## Hostinger app settings (both apps)

| Setting | Value |
| --- | --- |
| Node.js version | **22.x** (`engines` and `.nvmrc` say the same; Node 20 is end-of-life) |
| Install | `npm ci` (default) |
| Build command | `npm run build` → `next build --webpack`. Turbopack's PostCSS worker cannot start on Hostinger's builder (deploy of `22f72a4` failed that way); webpack runs PostCSS in-process. |
| Start command | `npm start` |
| Output | Next.js (managed by Hostinger) |

### Setting up pre-prod (once)

1. hPanel → Websites → add `staging.marwentravel.com` as a **Node.js app**
   connected to this repository, branch **`staging`**.
2. Create a separate MySQL database for it. Never point pre-prod at production data.
3. Set its environment variables (below) — its own `VOUCHER_SECRET`,
   `NEXT_PUBLIC_SITE_URL=https://staging.marwentravel.com`, and the same
   `SMTP_*` mailbox as production so testers receive real verification and
   set-password emails. Its database only ever holds test accounts, so no real
   partner can be mailed from it.
4. hPanel → Security → password-protect the staging site.
5. From your machine (Remote MySQL allowed for your IP only):
   `DATABASE_URL=<staging url> npx prisma migrate deploy`, then
   `DATABASE_URL=<staging url> npm run db:seed`, then copy the live site's
   public content with
   `ALLOW_IMPORT=preprod DATABASE_URL=<staging url> npm run db:import-live -- --yes`
   and, for a demo, `ALLOW_DEMO_SEED=preprod DATABASE_URL=<staging url> npm run db:demo`.

## Environment variables (hPanel → Advanced → Environment variables)

| Variable | Notes |
| --- | --- |
| `DATABASE_URL` | `mysql://user:pass@host:3306/db` |
| `NEXT_PUBLIC_SITE_URL` | Apex origin. Inlined at build — change ⇒ rebuild. Used in emails and voucher QR codes. |
| `VOUCHER_SECRET` | 32+ random chars. **Required in production** (the app refuses to sign vouchers without it). Never change it once vouchers exist. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | First admin only (`db:seed`). Remove `ADMIN_PASSWORD` after the first sign-in. |
| `SEED_SECRET` | Optional bearer token for `POST /api/seed`. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Images. Secrets never `NEXT_PUBLIC_`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | Transactional email through a Hostinger mailbox: `smtp.hostinger.com`, `465`, `auto-reply@marwentravel.com`, its password, `Marwen Travel <auto-reply@marwentravel.com>`. Replies go to `contact@` (Reply-To). Without them, emails are only logged (Admin → Sent emails). |
| `RESEND_API_KEY` | Optional alternative transport, used only when `SMTP_*` is unset. |
| `WHATSAPP_*` | Optional alerts for legacy website leads. |

`ADMIN_SESSION_SECRET` is **no longer used** (sessions are stored server-side
and revocable). Delete it from hPanel after the go-live below.

## Pre-prod settings sheet (staging.marwentravel.com)

Paste into hPanel → the staging app → Environment variables, then redeploy.

| Variable | Value for pre-prod |
| --- | --- |
| `DATABASE_URL` | `mysql://USER:PASSWORD@HOST:3306/STAGING_DB?connection_limit=5` — the **staging** database (hPanel → Databases), never production's |
| `NEXT_PUBLIC_SITE_URL` | `https://staging.marwentravel.com` (rebuild after changing: it is written into emails and voucher QR codes) |
| `VOUCHER_SECRET` | 48 random characters, different from production: `node -e "console.log(require('crypto').randomBytes(36).toString('base64url'))"` |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | First admin for `npm run db:seed`; remove `ADMIN_PASSWORD` after the first sign-in |
| `SMTP_HOST` / `SMTP_PORT` | `smtp.hostinger.com` / `465` |
| `SMTP_USER` / `SMTP_PASSWORD` | `auto-reply@marwentravel.com` / its mailbox password |
| `EMAIL_FROM` | `Marwen Travel <auto-reply@marwentravel.com>` |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | `lwakcrdc` |
| `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary console → Settings → API Keys |

Then, from a machine allowed in Remote MySQL for the staging database:

```bash
DATABASE_URL=<staging url> npx prisma migrate deploy
DATABASE_URL=<staging url> npm run db:seed
ALLOW_IMPORT=preprod DATABASE_URL=<staging url> npm run db:import-live -- --yes   # public content
```

**Verify** (both must be green before Marwen tests):

1. Sign in at `staging.marwentravel.com/admin` → **Administration → System check**: every line ✓ (database, migrations, mailbox login, sender, Cloudinary, site address, voucher key). Each red line says what to change.
2. On the same page, **Send a test email to me** → it must reach the inbox, not spam. Spam means SPF/DKIM/DMARC (below).
3. From a terminal the same checks run with `DATABASE_URL=… SMTP_…=… npm run preflight -- --send-test you@example.com`.

## What the application sends, and when

| Moment | To | Email |
| --- | --- | --- |
| Partner application submitted | applicant | confirm your email (link) |
| Email confirmed | applicant | **in review** acknowledgement |
| Email confirmed | Marwen (`contact@`) + admin bell | new application |
| Application approved | applicant | set-password link (single use; credentials are never emailed) |
| Application rejected | applicant | decision, with the reason if given |
| Reservation requested | partner + Marwen + admin bell | request received / to decide |
| Reservation confirmed | partner | confirmation + voucher PDF |
| Reservation declined / cancelled | partner | decision, refund amount |
| Money recorded | partner | statement movement |
| Contact form | sender | **automatic confirmation in their language** (max 3 per address per day; never repeats the message) |
| Contact form | Marwen (`contact@`) + desk bell | the message |
| Team invitation / password reset | that person | single-use link |

Desktop alerts: in the admin or partner space, **bell → Turn on desktop alerts**. The browser asks once; new items then appear as system notifications while the panel is open in any tab.

## Caching, capacity and monitoring

- **Caching (already configured in `next.config.mjs`)**: public pages are served by Hostinger's CDN for 60 s and refreshed in the background (`stale-while-revalidate`), so traffic spikes do not reach Node or MySQL. Admin, partner, voucher and private API responses are `no-store` and `noindex`. Content reads are cached in the app and invalidated on every admin edit.
- **Auto-scaling**: Hostinger's web and cloud plans do not scale automatically — a Node app gets the plan's fixed CPU/RAM. What keeps it fast is the CDN above, one Prisma pool capped at 5 connections, and rate limits on forms. If the hPanel resource graphs show the app at its limit, the step is the next Cloud plan (one click, no code change).
- **Monitoring**: add a free uptime monitor (e.g. UptimeRobot) on `https://marwentravel.com/api/health` every 5 minutes. It answers 503 when the database is down, so you hear about an outage before a partner does.

## Email on Hostinger (once)

1. hPanel → Emails → create the mailbox **`auto-reply@marwentravel.com`** (sending only) and keep **`contact@marwentravel.com`** for people.
2. hPanel → Emails → DNS: confirm **SPF**, **DKIM** and **DMARC** are green for `marwentravel.com` (Hostinger adds them for its own mail; without them messages land in spam).
3. On `contact@`, turn on the **auto-reply** for human mail ("We received your message, the Istanbul desk replies within the hour").
4. Set the `SMTP_*` variables above on both apps, redeploy, then from **Admin → Sent emails** check the next message shows **Sent**.

What the app sends: email verification, application decisions, set-password links (credentials are **never** emailed — accounts are activated through single-use links), reservation decisions with the voucher PDF, and operational alerts to `contact@`.

## Images (Cloudinary) — hardening checklist (once)

The code only signs uploads server-side and never uses fetch delivery. In the Cloudinary console:

- [ ] Settings → Upload → delete any **unsigned** upload preset.
- [ ] Settings → Security → **Restricted media types**: tick *Fetched URL* (closes the open-proxy route).
- [ ] Settings → Security → enable **Strict transformations** if you only use the sizes the site requests.
- [ ] Remove `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` from hPanel if it exists.

## Release to production (the order)

1. **Hotfix first** (independent of the platform): merge PR #2 (`hotfix/build-and-security` — Next security update, webpack build, Node 22). Close PR #1 (an old automated fix from July that would delete current files).
2. **Pre-prod**: push the platform to `staging`, set up the staging app (above), migrate its database, and let Marwen test with the checklist below.
3. **Go-live** (once Marwen approves): the one-time steps below, in order.

## Going live with the partner platform (one time)

The production database predates the migration history. The partner-platform
migration converts the old `AdminUser` table into `User` (admins keep their
passwords). Rehearse first, then run for real:

1. **Rehearse locally on real data.** Export production from phpMyAdmin
   (SQL, quick) to a file **outside the repo**, then
   `npm run db:import-dump -- C:\path\prod.sql --yes`. It rebuilds the local
   DB from the dump, baselines `0_init`, and runs every migration exactly as
   production will. Sign in with the production admin account to confirm.
2. **Back up production**: phpMyAdmin export, kept safely.
3. Set `VOUCHER_SECRET` in hPanel.
4. From a machine allowed in Remote MySQL:
   ```bash
   DATABASE_URL=<prod url> npx prisma migrate resolve --applied 0_init
   DATABASE_URL=<prod url> npx prisma migrate deploy
   DATABASE_URL=<prod url> npm run db:seed        # booking rules; admin untouched
   ```
5. Merge to `main` (deploys the code that expects the new schema).
6. Run the checklist below. Remove the Remote MySQL rule afterwards.

Order matters: step 4 before step 5. The new code cannot run on the old
schema, while the old code keeps serving the public pages on the new schema
(content tables are unchanged apart from wider image columns).

## Checklist after any deploy

- [ ] `/en`, `/fr`, `/tr`, `/ar` return 200; `www.` redirects to the apex.
- [ ] `/en/booking` and `/en/business` redirect to `/en/partners`.
- [ ] Admin sign-in works; **Admin → Team** lists the admins.
- [ ] Submit a test application with a real inbox you control → confirm → approve
      → set password → partner sign-in.
- [ ] Record a small deposit, request a reservation, confirm it: the voucher
      email arrives with the PDF; scanning the QR opens the verification page;
      a second "Mark as used" is refused.
- [ ] `npm run images:verify` reports 0 missing.
- [ ] `/robots.txt` disallows `/admin`, `/partner`, `/v/`; `/sitemap.xml` lists `/partners`.
