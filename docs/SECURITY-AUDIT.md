# Nagarkot Network — Security Audit

**Date:** 9 December 2026 · **Scope:** this repository (Next.js 16 app, Supabase migrations 000–003), the live site at `https://www.nagarkotnetwork.com`, and the production Supabase project `rqttbkxizpmqvxptwquo`. Probes of the live site and database used only the public (publishable) key.

> This review covers the code and configuration I could inspect. It is not a guarantee that the system is secure. Automated checks (`npm audit`, lint, typecheck) passing is not evidence of security on its own.

## Summary

| Severity | Found | Fixed in this release | Open (needs you) |
|---|---|---|---|
| Critical | 0 | — | — |
| High | 1 | 1 | 0 |
| Medium | 4 | 3 | 1 |
| Low | 5 | 3 | 2 |
| Informational | 6 | — | — |

## How the system is protected (verified)

- **Three layers of permission checks:** the admin UI hides what a role can't do; **every server action** calls `requirePermission()` and validates input with Zod; **Postgres** enforces the same rules with Row Level Security on every table plus triggers (`news_guard` for the editorial workflow, `profiles_guard` so only a super admin can create or change administrators).
- **Live RLS probe (anonymous key, 9 Dec 2026):** drafts, contact messages, subscribers, the activity log, media rows, Facebook tables and rate-limit rows all returned **no rows**; `publish_due_articles` returned **401**; the analytics functions returned **nothing** (they check `is_staff()` internally).
- **Facebook tokens:** AES-256-GCM encrypted at rest, stored in tables with **no** RLS policies (server-only), never sent to the browser or logged, and every Graph call is signed with `appsecret_proof`. OAuth `state` is random, bound to the signed-in user, compared in constant time and expires after 10 minutes.
- **XSS:** article HTML is sanitised with `sanitize-html` on save **and** on render (allow-listed tags, https-only images, YouTube-only iframes). Every other output goes through React escaping.
- **SQL injection:** all queries use the Supabase query builder or parameterised RPCs. The few `.or()` filter strings strip PostgREST metacharacters first.
- **Uploads:** every image is decoded and re-encoded by `sharp` (proves it is an image; SVG and HTML are refused; EXIF/GPS is stripped), with size and pixel limits; names are slugified and paths are server-generated (no path traversal).
- **Open redirects:** the `next=` parameter only accepts paths starting with `/admin` (not `//`); ad clicks only redirect to `https://` targets stored by admins.
- **Public forms:** honeypot field, signed timing token, a daily-salted IP hash (no raw IPs stored) and database rate limits.
- **Secrets:** no `.env` file has ever been committed (checked the entire git history), `.gitignore` excludes `.env*`, and server secrets live only in `src/lib/server-env.ts` (`import "server-only"`, so a client import fails the build).
- **Dependencies:** `npm audit --omit=dev` reports **0 vulnerabilities**.

## Findings

### HIGH-1 — No brute-force protection on admin sign-in · **FIXED**
Sign-in runs as a server action, so Supabase Auth sees the hosting server's IP address rather than the visitor's. Its own per-IP limits therefore cannot tell attackers apart.
**Fix:** `login()` and `requestPasswordReset()` now count attempts per visitor (salted IP hash) and per account (hashed email) in the existing `rate_limits` table: 10 attempts per visitor and 8 per account in 15 minutes (5 and 3 for password-reset emails). If the limiter is unavailable, sign-in still works (fail open, logged). Verified on production that the server key can call `rate_limit_hit` (first call allowed, second refused).

### MEDIUM-1 — Facebook callback could crash with HTTP 500 · **FIXED (root cause on Vercel not confirmed)**
`/api/facebook/callback` had no error handling. The settings check only confirmed that `TOKEN_ENCRYPTION_KEY` was **present**: a key that is set but not exactly 32 base64-encoded bytes makes `encryptSecret()` throw after a successful Facebook login, which gives an unhandled **HTTP 500**. That is the only throwing path in the handler's code. I could **not** read the Vercel runtime logs (no Vercel CLI login, browser extension not connected), so I can't confirm this was the production cause.
**Fix:** the key's format is now validated (the Social media settings page lists it under "Server setup" if it is wrong, and Connect stays disabled); `META_REDIRECT_URI` must have the form `https://<domain>/api/facebook/callback`; the whole callback is wrapped so every failure redirects back with a message. Unexpected errors are logged as `[facebook callback] step=<step> <error>` (never the code, tokens or URL), so the next failure names its cause in the Vercel logs.

### MEDIUM-2 — Newsletter sign-up could be flooded · **FIXED (server path)**
`subscribe()` had a honeypot but no timing token and no rate limit. **Fix:** a signed timing token plus 5 sign-ups per visitor per hour.
*Remaining (Low):* the RLS insert policy `newsletter: public signup` still lets anyone insert directly with the public key. Closing that needs an additive migration that routes sign-ups through a `security definer` function. It was not done because it is a production database change (see "Open items").

### MEDIUM-3 — Public sign-up is enabled in Supabase Auth · **OPEN (needs you)**
`GET /auth/v1/settings` shows `disable_signup: false`. Anyone can create a Supabase login. **They gain nothing today:** they have no `profiles` row, so every policy and permission check refuses them. Still, there's no reason to allow it, because staff accounts are created from **Users & roles** (that uses the service role and still works with sign-up disabled).
**Action:** Supabase Dashboard → Authentication → Sign In / Providers → turn off **Allow new users to sign up**.

### MEDIUM-4 — Duplicate-post guard could be overwritten during a Facebook share · **FIXED**
In `publishToFacebook()`, a failure before the record was claimed (for example "article not live") updated the share record to `failed` unconditionally. That could overwrite a record that another request was publishing at that moment. **Fix:** before the claim, failures only touch `pending`/`failed` records; a record in `publishing` is left alone.

### LOW-1 — No Content-Security-Policy · **FIXED**
Added a CSP to every response: scripts and connections only from this site (plus Supabase), frames only from YouTube and Facebook video, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'self'`. Inline scripts remain allowed, because Next.js needs them and the cached (prerendered) pages cannot carry per-request nonces. Tested in Chrome on six pages at five widths: **no CSP violations**.

### LOW-2 — Unvalidated "Share to Facebook" options · **FIXED**
`shareToFacebook()` passed `post_type`, `message` and `later_at` to the database unchecked. Now validated with Zod (`shareOptionsSchema`).

### LOW-3 — Upload endpoint: `Origin: null` gave HTTP 500; pixel limit only on the metadata read · **FIXED**
An unparseable `Origin` header is now treated as foreign (403). The `limitInputPixels` decompression-bomb guard now also applies to the decode pipeline.

### LOW-4 — Writers can set `is_exclusive` on their own drafts via the API · **OPEN**
The `news_guard` trigger resets breaking/featured/editor's-pick for journalists but not `is_exclusive`. The admin UI and server actions already block it; only a direct API call with a writer's own login could set it, and an editor still has to publish the article. A one-line additive migration fixes it (see "Open items").

### LOW-5 — Team members' role is publicly readable · **OPEN (by design, low risk)**
The `profiles: public team` policy exposes all columns of people shown on the Team page, including `role`. No email or private data is in that table.

### Informational
1. **Canonical host mismatch.** `NEXT_PUBLIC_SITE_URL` and the Meta redirect URI use `https://nagarkotnetwork.com`, but Vercel redirects that host to `www`. Canonicals, sitemaps and Facebook links therefore all point at a redirect. Fix this in Vercel → Domains: make `nagarkotnetwork.com` the primary domain and redirect `www` to it. No code change is needed, and it keeps the Meta configuration as it is.
2. **Missing articles return HTTP 200 with `noindex`.** This is Next.js streaming with Partial Prerendering: the status is sent before the lookup finishes. The page renders the not-found UI with `<meta name="robots" content="noindex">`, so search engines drop it.
3. **Password change does not ask for the current password.** Supabase's "Secure password change" setting (Authentication → Providers → Email) can require recent sign-in.
4. **No two-factor authentication.** Supabase supports TOTP MFA; this would be a future feature.
5. **Storage bucket accepts uploads of any declared image type up to 5 MB from staff logins directly** (bypassing `sharp`). It needs a staff login, and Supabase serves the file with the declared image content type.
6. **Error pages:** server errors show a generic message; stack traces are never sent to the browser (production build).

## Secrets review
- Git history (all commits): no `.env`, key, token or credentials file was ever committed.
- `.env.local` (local only, ignored): all required keys present; `TOKEN_ENCRYPTION_KEY` decodes to 32 bytes.
- No secret is printed in logs. The new log lines contain only a step name and an error message.
- **No secret exposure was found, so no rotation is required.** Rotate `META_APP_SECRET` and the Supabase secret key if anyone outside the team has seen the Vercel environment variables.

## Open items for the owner
1. Turn off Supabase public sign-up (MEDIUM-3).
2. Make the bare domain primary in Vercel → Domains (Informational 1).
3. Optional additive migration `004_hardening.sql`: route newsletter sign-ups through a rate-limited function and drop the direct-insert policy (MEDIUM-2 remainder); reset `is_exclusive` for writers in `news_guard` (LOW-4). Take a backup first and test it on a copy.
4. After the next Facebook connection attempt, check Vercel → Logs for `[facebook callback]` if it fails.
