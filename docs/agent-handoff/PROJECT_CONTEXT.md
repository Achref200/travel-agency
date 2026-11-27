# Project context for coding agents

## Authority and production constraints

- `AGENTS.md` is the required project rulebook. Read it before editing.
- `DEPLOY.md` documents production deployment and infrastructure constraints.
- Production is `marwentravel.com` on Hostinger. Pushes to `main` deploy directly; there is no staging environment. Treat deployment-related changes as live-site changes.
- The repository's actual package versions and scripts in `package.json` are authoritative if this document becomes stale.

## Architecture map

- Next.js 16.2, React 19, TypeScript, App Router, and `next-intl` locale routing.
- `src/app/[locale]` contains public pages; `src/app/admin` contains the admin UI; `src/app/api` contains API handlers.
- `src/lib/content.ts` is the shared cached content-read layer. Keep DB reads off the render path and invalidate the shared content tag after writes.
- `src/lib/prisma.ts` owns the sole server Prisma client. Server routes/actions/pages import that singleton; only standalone scripts under `scripts/` and `prisma/` may instantiate their own client.
- `src/config/site.ts` is the source of business contact details. Use `siteConfig.contact`; never duplicate phone/email constants.
- `src/lib/cloudinary.ts`, `src/lib/images.ts`, `src/lib/image-loader.ts`, and admin upload endpoints implement Cloudinary image handling. Content image URLs must be Cloudinary or same-origin public assets.
- `prisma/schema.prisma` defines MySQL-backed content and leads. `prisma/seed.ts` and `src/app/api/seed/route.ts` are different paths; the API seed route must remain protected.
- `src/proxy.ts` is the Next.js request proxy entry point for this project.

## Mandatory invariants

1. **Images:** Store content images on Cloudinary (`res.cloudinary.com`) or in the same-origin public assets. Hostinger disk is ephemeral. After changing image data or image references, run `npm run images:verify` against the intended database.
2. **Database connections:** Reuse `@/lib/prisma`; the MySQL connection cap is low. The shared client sets a low connection limit.
3. **Cached reads:** Route content reads through cached helpers in `@/lib/content`; new helpers must use `cached()`. Writes must call `revalidateTag(CONTENT_TAG)`.
4. **Mutations:** Never expose unauthenticated database mutations. `/api/seed` must remain protected by an admin session or `SEED_SECRET`.
5. **Secrets:** `.env*` files are ignored. Keep database credentials, `CLOUDINARY_API_SECRET`, `ADMIN_SESSION_SECRET`, and other private values server-side. Only browser-safe values use `NEXT_PUBLIC_`.
6. **Contact details:** Use `@/config/site`.
7. **Next APIs:** Route `params` may be Promises and must be awaited. `next/og` uses `ImageResponse`. Do not follow outdated App Router examples without checking the installed version.

## Working process

- Inspect the relevant implementation and `git status` before editing. Preserve unrelated user changes.
- Prefer small, focused changes and explain operational effects for DB, image, auth, and deploy changes.
- Every behaviour change ships with tests (`tests/`, Vitest). Before proposing a merge, run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` — CI runs the same — and report exactly what ran.
- Before any push to `main`, review the staged diff and confirm the change is intended for the live production site.
- Never include `.env`, credentials, local databases, runtime coordination artifacts, `node_modules`, or `.next` in commits.

## Agent-tool state

The `.autoclaw/`, `.claude/`, and `.clinerules/` paths may contain a mix of durable instructions and generated, local coordination state. Durable project guidance is archived under `docs/agent-handoff/`. Do not commit live inboxes, heartbeats, locks, message journals, SQLite stores, generated indexes, or session-specific task assignments. Recreate the agent tool's local state after cloning using that tool's normal initialization process.
