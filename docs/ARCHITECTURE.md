# Architecture

Marwen Travel is a B2B platform. Travel agencies ("partners") prepay a
balance, book Istanbul hotels and experiences for their clients, and receive
single-use vouchers once Marwen's team confirms. The public site is a
showcase that recruits partners; it shows no prices and takes no bookings.

## Surfaces

| Surface | Path | Audience | Caching / indexing |
| --- | --- | --- | --- |
| Showcase | `src/app/[locale]` (en, fr, tr, ar) | Public | CDN-cached, indexable |
| Partner application | `src/app/[locale]/partners` | Public | Indexable; confirmation page `noindex` |
| Partner space | `src/app/partner` | `PARTNER` | `no-store`, `noindex` |
| Back office | `src/app/admin` | `ADMIN`, `STAFF` | `no-store`, `noindex` |
| Voucher QR target | `src/app/v/[code]` → standalone `src/app/admin/scan` (relative redirect) | Staff | `no-store`, `noindex` |

All surfaces are one Next.js app: a second Hostinger app would double the
MySQL connection pool against a low cap. A `partners.` subdomain can later be
served from this app by a host rewrite in `src/proxy.ts`.

## Roles

| Role | Can |
| --- | --- |
| `PARTNER` | Read the catalogue with partner rates, request and withdraw own reservations, read own statement and vouchers, edit own contact details |
| `STAFF` | Decide reservations, redeem vouchers, read partner accounts, edit website content |
| `ADMIN` | Everything staff can, plus: record money (deposits, withdrawals, adjustments, reversals), approve partners, booking rules, audit and email logs, team accounts |

Defined once in `src/server/auth/permissions.ts`. Adding a role (e.g. a hotel
manager who scans vouchers) is: add it to the Prisma `Role` enum, give it
permissions there, add its login/home paths in `session.ts`.

## Layers

```
src/app/**              thin: parse input → gate (requirePartner / requireBackOffice) → call a module → revalidate
src/server/<module>     business logic; every protected function takes the acting user and calls assertCan
src/lib/                framework-agnostic helpers (SEO, images, content cache, rate limit)
src/components/app/     design-system kit for partner space + back office
src/components/ui|sections|layout   public site, same tokens
```

| Module | Owns |
| --- | --- |
| `auth/` | passwords (scrypt), DB sessions (hashed token, revocable), single-use set-password/reset tokens, permissions |
| `partners/` | applications (MX check → email confirmation → review), partner accounts |
| `team.ts` | admin/staff invitations, suspension (never self, never the last admin) |
| `ledger.ts` | append-only entries in cents; one wallet per currency: balance = Σ entries, held = Σ pending quotes, both per currency; statement + CSV |
| `bookings.ts` | quote from the live catalogue, request (balance hold under a row lock), approve (charge + voucher, one transaction), reject, cancel (refund + revoke) |
| `availability.ts` | booking window and closed periods, evaluated in Europe/Istanbul |
| `vouchers/` | issue, HMAC-signed QR, on-demand PDF, atomic single-use redemption |
| `email/` | templates and sending (provider or logged), `notifications.ts` in-app, `audit.ts` |

## Invariants

- Money is an integer number of cents plus a currency. No `Float` in the ledger.
- Products (hotels, experiences, transfer routes) are priced in USD (default) or
  EUR. A partner has one wallet per currency: a reservation is held, charged and
  refunded only in its product's currency, and wallets are never added together
  or converted. Pure rules live in `src/server/wallets.ts`.
- Ledger and audit rows are never updated or deleted.
- Any check-then-write on a balance happens under `lockPartner` in one transaction.
- Voucher redemption is a single `UPDATE … WHERE status = 'ISSUED'`; the QR
  carries `HMAC(VOUCHER_SECRET, id:nonce)`, and revocation rotates the nonce.
- No password is ever sent by email; links are single-use and expire.
- Prices are computed on the server from the catalogue; the client never sends one.
- Content images are Cloudinary URLs; no stock photography, no invented figures.

## Design system

Airbnb's structure (white canvas, one sans family, hairlines, 8px controls,
14px media and cards, one elevation shadow, 2px ink focus) with the Marwen
logo navy `#091022` as brand colour; gold is a rare accent. Tokens live in
`src/app/globals.css`; the app kit is `src/components/app/`. No entrance or
parallax animation; motion only in response to an action.

## Testing

- Unit (`tests/unit`): money, availability, permissions, tokens, voucher
  signatures, email escaping, SEO, redirects, proxy matcher.
- Integration (`tests/integration`, real MariaDB, run in CI): application →
  account, the €5,000 scenario, concurrent spending, concurrent redemption,
  forged QR, cancellation/refund/revocation, ledger corrections, staff limits,
  last-admin protection.
