# Nagarkot Network — Deployment Guide

| | |
|---|---|
| Repository | https://github.com/rachitpokhrel173/Nagarkot_Network (branch `main`) |
| Hosting | Vercel (Git integration: every push to `main` deploys to production) |
| Database / auth / files | Supabase project `rqttbkxizpmqvxptwquo` |
| Live site | https://www.nagarkotnetwork.com (the bare domain redirects here) |
| Admin | https://www.nagarkotnetwork.com/admin |
| Stack | Next.js 16 (App Router, Cache Components / Partial Prerendering), React 19, TypeScript, Tailwind CSS 4, Supabase, Tiptap 3 |

## 1. Normal release
1. Work on a branch; run the checks:
   ```bash
   npm ci
   npm run typecheck && npm run lint && npm run test:node && npm run build
   ```
   (`npm test` runs Vitest; on the developer's Windows PC Vitest is blocked by Application Control, so use `npm run test:node` there.)
2. Merge or push to `main` with a normal (never forced) push. Vercel builds and deploys automatically.
3. In Vercel → **Deployments**, wait for **Ready**, open the build log, then **Logs** (runtime) for a few minutes.
4. Smoke test: homepage, one article, `/admin/login`, sign in, open the dashboard, `/sitemap.xml`.
5. **Rollback:** Vercel → Deployments → the previous good deployment → **⋯ → Promote to Production** (instant; no rebuild).

## 2. Environment variables (Vercel → Settings → Environment Variables, Production)

Never paste real values into code, chat, tickets or commits. Before changing a variable, check the existing value: overwriting `TOKEN_ENCRYPTION_KEY` disconnects Facebook, and overwriting Supabase keys breaks the site.

| Name | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | yes | Public address used in links, sitemaps and Facebook posts. Must match the **primary** domain (see §5). |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase → Project settings → API (publishable key). |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | **Secret.** Server only. |
| `TOKEN_ENCRYPTION_KEY` | yes | **Secret.** Exactly 32 random bytes, base64 (44 characters): `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. The admin's Social media page now reports a wrong format. |
| `CRON_SECRET` | yes | **Secret.** Protects `/api/cron`. |
| `FORM_SECRET` | recommended | **Secret.** Signs public-form tokens (falls back to `CRON_SECRET`). |
| `META_APP_ID`, `NEXT_PUBLIC_META_APP_ID` | for Facebook | `2981782148868035` |
| `META_APP_SECRET` | for Facebook | **Secret.** Meta → App settings → Basic. |
| `META_LOGIN_CONFIGURATION_ID` | for Facebook | `30748895474699296` |
| `META_REDIRECT_URI` | for Facebook | `https://nagarkotnetwork.com/api/facebook/callback`. Must be **identical** to the Valid OAuth Redirect URI in Meta. |
| `FACEBOOK_GRAPH_API_VERSION` | optional | e.g. `v24.0`; empty = the app's default version. |
| `RESEND_API_KEY`, `NEWSLETTER_FROM` | optional | Enables newsletter sending. Currently **not set**, so sending is disabled. |
| `WEATHER_*`, `NEXT_PUBLIC_YOUTUBE_URL`, `NEXT_PUBLIC_INSTAGRAM_URL` | optional | |

Changing a `NEXT_PUBLIC_*` value requires a **redeploy** (it is built into the pages).

## 3. Database
- Migrations live in `supabase/migrations/` (`000` → `003`). All are **additive and re-runnable**. This release adds **no** migration.
- **Before any future migration:**
  1. Back up: Supabase → Database → Backups (paid plans), or `pg_dump --schema=public -Fc` with the database connection string.
  2. Record row counts (`news`, `categories`, `profiles`, `newsletter_subscribers`).
  3. Test on a copy (a Supabase branch or a separate project) first.
  4. Run the file in the SQL Editor (each file is one transaction), then compare the counts.
- **Never** reset the database, drop or truncate tables, or delete articles or users to "fix" something.
- The last local export (`db-backups/rqttbkxizpmqvxptwquo-20261208-200243`, on the developer's PC) was taken **before** the current articles existed. **Take a fresh backup now.**

## 4. Scheduler (cron)
Scheduled articles appear on time without a job. The scheduler is needed for **scheduled Facebook shares** and to tidy article status. Call it every 5 minutes:
```
GET https://www.nagarkotnetwork.com/api/cron
Authorization: Bearer <CRON_SECRET>
```
Easiest: a free **cron-job.org** job with that URL and header. (Vercel Cron in `vercel.json` needs the Pro plan for 5-minute schedules; the Hobby plan only allows one run per day, and an over-frequent schedule makes the deploy fail.) As a fallback, opening the admin dashboard also processes due shares.

## 5. Domains (action recommended)
Today `nagarkotnetwork.com` 308-redirects to `www.nagarkotnetwork.com`, while the site's canonical URLs, sitemaps, Facebook links and the Meta redirect URI all use the bare domain. Pick **one** primary host:
- **Recommended:** Vercel → Settings → Domains → make `nagarkotnetwork.com` the primary and set `www.nagarkotnetwork.com` to redirect to it. Nothing else changes.
- Alternative: keep `www` as primary, then set `NEXT_PUBLIC_SITE_URL` and `META_REDIRECT_URI` to `https://www.nagarkotnetwork.com…`, update the Valid OAuth Redirect URI and callback URLs in Meta, and the Site URL and Redirect URLs in Supabase Auth, then redeploy.

## 6. Supabase Auth settings
- **Authentication → Sign In / Providers:** turn **off** "Allow new users to sign up" (it is currently on). Staff are created from Admin → Users & roles.
- **URL Configuration:** Site URL = the primary domain; Redirect URLs include `https://<primary-domain>/api/auth/callback` (password-reset links).
- **Email:** Supabase's built-in mailer sends very few emails per hour. For reliable password-reset emails, set up custom SMTP (for example Resend) under Authentication → Emails.

## 7. Facebook (Meta) checklist
- App `2981782148868035`, Facebook Login for Business, configuration `30748895474699296` with only `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`.
- Valid OAuth Redirect URI = `META_REDIRECT_URI`, character for character.
- Deauthorize callback: `/api/facebook/deauthorize`; data deletion callback: `/api/facebook/data-deletion`; privacy policy: `/privacy-policy`.
- Recommended: App settings → Advanced → **Require App Secret** = on (every call already sends `appsecret_proof`).
- While the app is in **Development mode**, only people with a role on the app can connect, and posts may be visible only to them. Public posting needs **Business Verification + App Review** and then switching to **Live**. Do not switch to Live before App Review is approved.

## 8. Monitoring and troubleshooting
| Symptom | Where to look |
|---|---|
| Facebook connect fails | Admin → Settings → Social media (message at the top and the "Server setup" card); Vercel → Logs, search `[facebook callback]`. The log names the failing step. |
| Facebook share failed | Admin → Facebook publishing (error per article; **Retry** only after checking the Page) |
| Sign-in problems | Vercel → Logs, search `[login]`; Supabase → Authentication → Logs |
| Upload errors | The message shown under the upload box; Supabase → Storage → `news-images` |
| Site shows old content | Pages refresh about a minute after saving; check the deployment is Ready |
