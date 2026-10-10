# Recovery and local deletion checklist

This checklist describes what a fresh clone restores and what must be preserved separately. **Do not delete the only copy of private credentials or untracked work.**

## Before deleting a local working copy

1. Confirm every desired source/doc change is committed and pushed. Check `git status --short --branch` and the latest commit on GitHub.
2. Back up the local `.env` securely if the credentials are needed. `.env` is intentionally ignored and is never pushed. Prefer retrieving/rotating credentials through the provider's secure console; do not paste secrets into Git, issues, or chat.
3. Check for ignored and untracked files (`git status --ignored --short`) and preserve anything valuable that is not in Git. In this project, `node_modules/`, `.next/`, and `next-env.d.ts` are generated/recreatable; `.env` is not.
4. Confirm the production database and Cloudinary account are accessible independently. Their contents live outside this repository and are not backed up by Git.
5. If AutoClaw, Claude Code, or Cline has local memory/task state that matters, export it through that tool before deleting. Runtime coordination files are deliberately excluded from Git; the durable setup guidance is archived in this directory.

## Restore on a new machine

1. Install Git and a Node.js version supported by this project's Next.js version.
2. Clone the GitHub repository and check out the desired branch (production uses `main`).
3. Read `AGENTS.md`, this repository's `README.md`, `DEPLOY.md`, and `PROJECT_CONTEXT.md`.
4. Create `.env` from `.env.example` and securely provide the needed values. Do not commit it. `NEXT_PUBLIC_*` values are public and are embedded at build time; private secrets must stay server-side.
5. Run `npm ci`; the postinstall hook generates Prisma Client.
6. Run `npm run dev` for local development. Configure a safe development database before running seed, migration, admin, or image commands.
7. Reinitialize optional agent tools as needed. Their machine-local state is not required to build or run the website.

## What Git does and does not restore

Git restores tracked source code, public assets, package manifests/lockfile, Prisma schema/scripts, and checked-in documentation. It does not restore:

- `.env` or any credentials/secrets;
- `node_modules`, `.next`, or generated `next-env.d.ts`;
- production MySQL rows, Cloudinary media/account access, Hostinger environment variables, or domain/DNS configuration;
- local agent indexes, queues, inboxes, heartbeats, locks, session logs, or generated coordination databases;
- untracked/ignored user work.

A clean clone is a recoverable source checkout, not a backup of external services or secrets. Verify access to those independently before deleting the local project.
