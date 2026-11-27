# Architecture

Marwen Travel is moving from a public showcase with an admin CMS to a B2B
platform: partners prepay a balance, book on behalf of their clients, and
receive single-use vouchers once Marwen approves. This document fixes the
target structure so each phase lands in the right place. Existing code moves
into it only when a phase touches it — no big-bang reshuffle.

## Surfaces

| Surface | Path | Audience | Caching / indexing |
| --- | --- | --- | --- |
| Showcase | `src/app/[locale]` | Public, 4 locales | CDN-cached, indexable |
| Partner space | `src/app/partner` | Role `PARTNER` | `no-store`, `noindex` |
| Back office | `src/app/admin` | Role `ADMIN` | `no-store`, `noindex` |
| API | `src/app/api` | Webhooks, uploads, public forms | `no-store` unless read-only |

The partner space is a path of the same app, not a second Hostinger app: a
second app would double the MySQL connection pool against a low cap. A
`partners.` subdomain can later be served from the same app by a host rewrite
in `src/proxy.ts`.

## Layers

```
src/app/**            thin: parse input (zod) → authorize → call a module → revalidate
src/server/<domain>/  server-only business logic; the only code that writes to the DB
src/lib/              framework-agnostic helpers (formatting, SEO, images)
src/components/ui/    design-system primitives; feature components compose them
```

Planned domain modules under `src/server/`:

| Module | Owns |
| --- | --- |
| `auth` | users, roles, DB-backed revocable sessions, password + set-password tokens, `can(actor, permission)` |
| `partners` | applications (email-verified), approval/rejection, partner profile |
| `ledger` | append-only entries in integer minor units; balance is derived, never stored |
| `bookings` | partner booking lifecycle and availability rules (booking window, blackout periods) |
| `vouchers` | issuance, PDF rendering on demand, atomic single-use redemption, revocation |
| `notifications` | email (Resend), WhatsApp, in-app notifications |
| `audit` | append-only record of who did what, used by every module above |

## Invariants

- **Money** is an integer amount of minor units plus a currency code. No `Float`.
- **Ledger and audit rows are never updated or deleted.** Corrections are
  reversing entries carrying a reason and the acting user.
- **Vouchers**: the QR carries a random 128-bit token; only its SHA-256 hash is
  stored. Redemption is a single conditional `UPDATE … WHERE status = 'ISSUED'`
  so two concurrent scans cannot both succeed, and it requires an authenticated
  role.
- **Authorization lives in modules**, not only in layouts: every module
  function takes the acting user and checks permission itself.
- **Dates** for availability are evaluated in `Europe/Istanbul`, server-side.
- Plus everything in `AGENTS.md` (one Prisma client, Cloudinary images, cached
  public reads, server-side secrets).

## Testing

- Unit (`tests/`, Vitest): pure rules — money maths, availability, state
  machines, permissions, token handling.
- Integration: module functions against a real MySQL (CI service container).
- End-to-end (Playwright): apply → approve → set password → book → approve →
  voucher → redeem → second redeem rejected.
