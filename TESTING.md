# Testing report

Date: 2026-12-08 · Node 24.13 · Next.js 16.5.0 (Turbopack) · Windows 11

## Automated checks: all passing

| Check | Command | Result |
|---|---|---|
| Route types + TypeScript | `npm run typecheck` | 0 errors |
| ESLint (Next + React Compiler rules) | `npm run lint` | 0 errors, 0 warnings |
| Unit tests | `npm run test:node` | 39 / 39 passed (12 suites) |
| Production build | `npm run build` | Success: 56 pages; public pages partially prerendered, admin per-request |

> `npm test` (vitest) could not start on the development machine: Windows Application Control blocks the native
> binary of vitest's bundler (rolldown). This is an OS policy, so it was not worked around. The same test files were run
> with Node's built-in runner (`npm run test:node`, see `tests/node/`). On CI or other machines `npm test` runs them with vitest.

### What the unit tests cover (`tests/`)
- **format:** slug generation (English and Nepali, length cap, matches the editor's validation rule), word count, reading time, excerpts, Nepali digits, article URLs, video embeds limited to YouTube and Facebook (rejects `javascript:` and unknown hosts).
- **crypto:** AES-256-GCM token round trip, fresh IV per encryption, tampered ciphertext rejected, constant-time compare, token redaction for logs.
- **validation:** article input (required headline, https-only images, known statuses, slug rules, Facebook options), category slugs, ad date order and positions, new-user role and password rules, contact email.
- **content:** HTML sanitiser strips scripts, event handlers, `javascript:` links, non-YouTube iframes and non-https images, and keeps editor formatting. External links get `noopener noreferrer nofollow`. Legacy plain text becomes escaped paragraphs. Ad split keeps all text.
- **facebook:** default caption order and empty-part handling; Meta `signed_request` verification (valid signature accepted; wrong secret, wrong algorithm and garbage rejected).
- **roles:** writers cannot publish or delete; editors cannot delete or manage users; social-media role is share-only; only super admins manage admins and the Facebook connection; missing roles get nothing.

Two bugs found by these checks were fixed in code (not in the tests):
1. `escapeHtml` did not escape single quotes.
2. The legacy redirect `/article.html?id=N` never matched, because the `\d` escape was lost in a TypeScript string, so it sent readers to the homepage.

## Runtime smoke test (`next start`, no Supabase credentials on the test machine)

| Request | Expected | Got |
|---|---|---|
| `GET /`, `/category/x`, `/search?q=`, info pages | 200 | 200 |
| `GET /news/unknown` | not-found page with `noindex` | 404 page, `<meta name="robots" content="noindex">` |
| `GET /article.html?id=12` | permanent redirect to `/news/12` | 308 → `/news/12` |
| `GET /manifest.json` | redirect to new manifest | 308 |
| `GET /robots.txt`, `/sitemap.xml`, `/news-sitemap.xml`, `/rss.xml` | 200 | 200 |
| `GET /api/cron` (no or wrong token) | 401 | 401 |
| `POST /api/facebook/data-deletion` (forged `signed_request`) | 400 | 400 |
| `POST /api/facebook/deauthorize` (invalid) | 400 | 400 |
| `GET /api/facebook/login` (signed out) | redirect to login | 307 → `/admin/login` |
| `POST /api/admin/media` (signed out) | 401 | 401 |
| `GET /admin/export/*` (signed out) | 403 | 403 |
| Security headers on `/` | HSTS, nosniff, SAMEORIGIN, Referrer-Policy | present |
| Server log | no errors | no errors |

## Not tested here (needs real credentials): please check after deploying

These paths need the live Supabase project and Meta app, which were deliberately not used from the development machine:

1. Run the migrations on a **staging copy** first (or after a backup) and compare article counts (README §3).
2. Sign in as super admin and walk through the full workflow:
   - a journalist writes and submits;
   - an editor approves and schedules;
   - the cron publishes;
   - the article appears on the homepage, in its category and in the sitemap.
3. Editor: upload an image (try a phone photo with GPS: the stored WebP must have no EXIF), autosave, restore a revision, and edit the same article in two tabs (the second save must be refused).
4. Facebook (with the app in Development mode, as an app admin):
   - connect the Page;
   - run Test connection;
   - share an article as a link post and as a photo post;
   - schedule a share for later and trigger `/api/cron`;
   - disconnect.
5. Public forms: contact message, comment (appears only after approval), newsletter signup and unsubscribe link.
6. Ads: impressions increase when the ad is scrolled into view; the click count increases via `/go/ad/<id>`.
7. Roles: sign in as each role and confirm the sidebar and actions match the table in the README. Also try a forbidden action directly; it must be refused by the database too.
