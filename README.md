# Marwen Travel

Production website for Marwen Travel: a multilingual Next.js App Router site with tour, hotel, vehicle, booking, contact, and admin content workflows.

- **Production:** https://marwentravel.com
- **Hosting:** Hostinger Node.js/Next.js preset; pushing to `main` deploys directly to production.
- **Stack:** Next.js 16.2, React 19, TypeScript, Prisma 6, MySQL, `next-intl`, Cloudinary.

## Start here

1. Read [`AGENTS.md`](AGENTS.md) for non-negotiable implementation rules.
2. Read [`DEPLOY.md`](DEPLOY.md) before changing deployment, database, images, or production settings.
3. Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the target structure (showcase, partner space, back office) and its invariants.
4. Read [`docs/agent-handoff/PROJECT_CONTEXT.md`](docs/agent-handoff/PROJECT_CONTEXT.md) for architecture and working conventions.
5. Read [`docs/agent-handoff/RECOVERY_AND_LOCAL_DELETION.md`](docs/agent-handoff/RECOVERY_AND_LOCAL_DELETION.md) before deleting or moving a working copy.
6. Archived agent-tool instructions are in [`docs/agent-handoff/agent-rules`](docs/agent-handoff/agent-rules/README.md).

## Local setup

Requirements: Node.js compatible with Next.js 16, npm, and access to the required environment values. Install dependencies and generate the Prisma client:

```bash
npm ci
```

Create `.env` from `.env.example` and fill in credentials locally. Never commit `.env` or send its contents in chat. Start the app with:

```bash
npm run dev
```

Common commands:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local development server |
| `npm run build` | Production build |
| `npm run lint` | ESLint |
| `npm run db:push` | Apply Prisma schema to configured database; inspect target first |
| `npm run db:seed` | Seed configured database; inspect target first |
| `npm run db:admin` | Create/update admin via standalone CLI; inspect script and target first |
| `npm run images:verify` | Verify image references against configured database |
| `npm run images:migrate -- --dry-run` | Preview image migration |
| `npm run images:migrate` | Migrate image data; requires operational care |

Do not point local experiments at production data unless that is the intended task. Build-time database access is unavailable on Hostinger; see `DEPLOY.md`.

## Deployment

There is no staging environment. A push to `main` deploys to the live site. Follow `DEPLOY.md` and review the full diff before pushing. Keep secrets in Hostinger hPanel/local secret storage, never in Git.

## Repository contents

- `src/app/[locale]`: public localized pages.
- `src/app/admin` and `src/app/api`: admin UI and server endpoints.
- `src/components`: shared UI, layout, motion, and content sections.
- `src/lib`: Prisma, cached content, authentication, Cloudinary, booking, validation, and SEO helpers.
- `src/config/site.ts`: canonical site and business contact configuration.
- `src/data`: baseline/static content.
- `prisma`: schema and standalone CLI/seed scripts.
- `scripts`: image verification and migration utilities.
- `public`: tracked public assets.

For durable agent guidance and source history, use version control and the handoff docs. Machine-specific generated state, secrets, dependencies, and production database contents are not repository files.
