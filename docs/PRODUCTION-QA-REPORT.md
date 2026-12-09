# Nagarkot Network — Production QA Report

**Date:** 9 December 2026 · **Code tested:** `main` plus the handover changes (see the final commit).

Statuses: **PASS** = verified working · **FIXED** = problem corrected and retested · **BLOCKED** = needs access or action from the owner · **PENDING** = not verified · **FAILED** = tested and failed.

Only checks that were actually run are marked PASS or FIXED.

## 1. Automated checks

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASS**, 0 errors |
| Lint | `npm run lint` (ESLint 10, next config) | **PASS**, 0 problems |
| Unit tests | `npm run test:node` | **PASS**, 44/44 (39 existing + 5 new in `tests/hardening.test.ts`) |
| Production build | `npm run build` | **PASS** |
| Dependency audit | `npm audit --omit=dev` | **PASS**, 0 vulnerabilities |
| `npx vitest run` | — | **BLOCKED** on this Windows PC: Application Control blocks the rolldown native binary. The same tests run under Node's test runner (above). Vitest works in CI/Linux. |
| End-to-end, integration and API test suites | — | **PENDING**: the project has none. The route probes and browser checks below were run by hand. |

## 2. Live site and route probes (production, `https://www.nagarkotnetwork.com`)

| Check | Result |
|---|---|
| Homepage `/` | **PASS** 200, served from the Vercel cache (`X-Vercel-Cache: HIT`) |
| `/admin`, `/api/facebook/login`, `/api/facebook/callback` without a session | **PASS**, 307 to `/admin/login` |
| `/api/cron` without the secret | **PASS** 401 |
| `/robots.txt`, `/sitemap.xml`, `/news-sitemap.xml`, `/rss.xml`, `/manifest.webmanifest` | **PASS** 200 |
| Old URLs: `/article.html?id=N` → `/news/N` → current slug | **PASS** (308 permanent redirects) |
| Unknown page | **PASS** 404 |
| Unknown article `/news/999999` | **PASS (with note)**: not-found page with `noindex`, but HTTP 200 (streaming; see SECURITY-AUDIT Informational 2) |
| Security headers (HSTS, nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy) | **PASS** on live; **CSP FIXED** (added, verified locally) |
| Bare domain `nagarkotnetwork.com` | Redirects 308 to `www`. Works, but canonical URLs point at the redirect (**BLOCKED**: Vercel domain setting, owner action) |

## 3. Database (production Supabase, read-only probes with the public key)

| Check | Result |
|---|---|
| Anonymous visitors cannot read drafts, messages, subscribers, activity log, media, Facebook tables or rate limits | **PASS** |
| Anonymous visitors cannot run `publish_due_articles` | **PASS** (401) |
| Analytics functions return nothing to anonymous visitors | **PASS** |
| Server key can use the rate limiter (login and newsletter throttling) | **PASS** |
| Public Auth sign-up disabled | **FAILED**: it is enabled (no impact today; see SECURITY-AUDIT MEDIUM-3) |
| Row counts and Facebook connection state via SQL | **BLOCKED**: the Supabase CLI requires your confirmation to run SQL on production |
| Database changes in this release | **None.** No migration was written or run. |

## 4. Responsive and browser testing

Chrome 158 headless, driven through the DevTools Protocol with true device emulation (`mobile: true` below 800 px). Pages: home, an article, a category, search (Nepali query), contact, admin sign-in. Widths: 1920, 1366, 768, 390, 320.

| Check | Result |
|---|---|
| Horizontal scrolling (document wider than the viewport) | **PASS**: none on any page at any width (30/30) |
| JavaScript errors / uncaught exceptions | **PASS**: none |
| CSP violations with the new policy | **PASS**: none |
| Nepali (Devanagari) rendering, Bikram Sambat dates | **PASS** (screenshots in `docs/images/`) |
| Console warnings | One harmless warning on mobile: the desktop logo is preloaded but not shown |
| Touch targets | Small (<24 px) targets are mostly inline text links in the menus and footer (permitted inline). Not changed. |
| Second browser (Edge/Firefox/Safari) | **PENDING**. Edge is installed on this PC but was not run. |
| Admin panel layout at all widths | **BLOCKED**: needs a signed-in admin (see §6) |

## 5. Bugs found and fixed

| # | Bug | Status |
|---|---|---|
| B1 | **Image uploads failed on Vercel for normal phone photos.** All selected files went in one request, and Vercel rejects request bodies over 4.5 MB before the code runs (HTTP 413), while the uploader promised 10 MB. Uploads now go one file per request, and photos over 4 MB are scaled down in the browser (max 2560 px, JPEG) before sending; the server still validates and re-encodes everything. | **FIXED** (built and type-checked; the upload itself needs a signed-in test, see §6) |
| B2 | Facebook OAuth callback could end in HTTP 500 (unhandled error; invalid `TOKEN_ENCRYPTION_KEY` not detected). | **FIXED** in code; the production cause is unconfirmed (no log access) |
| B3 | A failed Facebook share could overwrite a share that was publishing at that moment (duplicate-post guard). | **FIXED** |
| B4 | Upload endpoint gave HTTP 500 for `Origin: null`. | **FIXED** (now 403; unauthenticated requests get 401, verified) |
| B5 | Newsletter form had no bot timing check or rate limit. | **FIXED** |
| B6 | Admin sign-in had no effective brute-force limit. | **FIXED** |
| B7 | The unit-test loader could not import modules that use `next/headers`. | **FIXED** |

Content issue (not code): a tag named **"a"** appears in the Trending strip and the sitemap (`/tag/a`). Rename or delete it in **Tags**.

## 6. User journeys

| Journey | Status | Notes |
|---|---|---|
| 1. Admin login → create news → image → category → draft → preview → publish | **BLOCKED** | Needs a signed-in admin. I do not have (and must not type) production passwords, and the browser extension was not connected. The code path was reviewed end to end. |
| 2. Visitor → home → category → article → share | **PASS** (public pages and share buttons render at all widths). The share links themselves were not clicked. |
| 3. Admin → moderate comment | **BLOCKED** (needs sign-in) |
| 4. Super admin → create user → role → access restrictions | **BLOCKED** (needs sign-in). Server and database enforcement reviewed: admins cannot create or change administrators (action check plus `profiles_guard` trigger). |
| 5. Connect Facebook → select Page → publish a test article | **BLOCKED**: needs the super admin's Facebook login and Meta app access. Do **not** test with a public article; see CLIENT-HANDOVER §8. |
| 6. Newsletter → subscribers → send | **BLOCKED**: sending is disabled because `RESEND_API_KEY` is empty. The admin page says so; nothing is faked. |

## 7. Performance and SEO (measured)

| Check | Result |
|---|---|
| Homepage response (cached) | 0.3–0.65 s total from this PC to Vercel (`iad1`) |
| Article page, cold | ~2.4 s on first request; cached afterwards |
| Article metadata | **PASS**: unique title, description, canonical, Open Graph (1200×630 image), Twitter `summary_large_image` |
| Structured data | **PASS**: `NewsArticle`, `BreadcrumbList`, `NewsMediaOrganization`, `WebSite` + `SearchAction` |
| Sitemaps / robots | **PASS**: `sitemap.xml`, `news-sitemap.xml`; `/admin`, `/api/`, `/search` disallowed |
| Nepali slugs | **PASS**: percent-encoded in sitemaps, resolve correctly |
| Lighthouse scores | **PENDING**: not run. No score is claimed. |

## 8. Known limitations
- No cron is configured in this repository (`vercel.json` absent). Scheduled **articles** still appear on time (the read rules show them once their time passes, and the cached pages refresh within minutes). Scheduled **Facebook shares** go out when `/api/cron` is called, or as a fallback the next time someone opens the admin dashboard. Whether an external cron already exists could not be checked. See DEPLOYMENT-GUIDE §4.
- Email (newsletter, password reset through Supabase's default mailer) has low sending limits until a provider is configured.
