# नगरकोट नेटवर्क (Nagarkot Network): news website and newsroom CMS

The Nepali news site at **https://nagarkotnetwork.com** plus its newsroom (`/admin`). Editors write, review,
schedule and publish articles; published articles can be shared to the **Nagarkot Network** Facebook Page automatically.

**Stack:** Next.js 16 (App Router, Cache Components, Partial Prerendering) · TypeScript · Tailwind CSS 4 ·
Supabase (Postgres + Row Level Security, Auth, Storage) · Tiptap 3 editor · Zod · sharp

> **Production safety.** Every database change in this repository is *additive*: it adds tables, columns,
> functions and policies; it never drops, truncates or rewrites existing articles, categories or accounts.
> Still, **back up before running migrations** (see [Migrations](#3-database-migrations-run-in-order-with-a-backup)).

---

## Contents

1. [What's included](#1-whats-included)
2. [Architecture](#2-architecture)
3. [Database migrations](#3-database-migrations-run-in-order-with-a-backup)
4. [Environment variables](#4-environment-variables)
5. [First administrator](#5-first-administrator)
6. [Facebook Page publishing (Meta setup)](#6-facebook-page-publishing-meta-setup)
7. [Scheduler (cron)](#7-scheduler-cron)
8. [Deployment](#8-deployment)
9. [Development & testing](#9-development--testing)
10. [Operations notes](#10-operations-notes)

---

## 1. What's included

### Public website
- **Homepage:** top bar (Bikram Sambat and AD date, Nagarkot weather, contact, social links), masthead, sticky category navigation, breaking-news ticker, lead story, latest news, editor's picks, exclusives, category sections, opinion, videos, photo stories, most read and trending, ad slots, newsletter signup, footer.
- **Article page** `/news/<slug>`: byline and author box, reading time, updated time, share bar (Facebook, Messenger, WhatsApp, X, copy, native share), gallery, video, tags, related news, moderated comments, in-article ad, `NewsArticle` and `BreadcrumbList` structured data.
  - Old URLs keep working: `/news/123`, renamed slugs and `/article.html?id=123` all redirect permanently.
- **Listings:** category, tag, author, latest, videos, photos, with pagination.
- **Search** with live suggestions, recent searches (stored only in the visitor's browser) and popular tags.
- **Info pages:** About, Contact (spam-protected form), Team, Editorial Policy, Advertise, Privacy Policy, Terms, Data Deletion.
- **SEO:** `sitemap.xml`, Google News `news-sitemap.xml`, `rss.xml`, `robots.txt`, canonical URLs, Open Graph and Twitter cards, Organization and WebSite structured data.

### Newsroom (`/admin`)
| Area | What it does |
|---|---|
| Dashboard | Real counts (published today, live, drafts, awaiting review, scheduled), views per day chart, views by category, recent articles, review queue, most read, Facebook status |
| News | Filters (all, mine, published, draft, pending, approved, scheduled, archived, breaking, featured), search by headline or author, category filter, bulk actions, duplicate, archive, permanent delete with confirmation |
| Editor | Tiptap rich text (headings, lists, quotes, links, images from the library, YouTube, tables, alignment), autosave every 30 s for drafts, revision history with restore, slug control, SEO fields with Google preview, featured image, gallery, video, tags, placement flags, comments toggle, word count and reading time, duplicate-headline warning, conflict protection when two people edit, preview |
| Workflow | `draft → pending_review → approved → scheduled/published → archived`. Writers submit; editors approve, publish and schedule. Enforced in the UI, the server actions **and** the database |
| Facebook | Share now, when the article goes live, or at a chosen time; link or photo post; editable caption; status (Not shared / Pending / Publishing / Published / Failed), retry, cancel; publishing log |
| Media library | Server-validated uploads (re-encoded to WebP, EXIF/GPS stripped), alt text and captions, search, folders, in-use check before deleting |
| Categories and tags | Reorder; delete safely by moving articles first; rename and merge tags |
| Ads | Six positions, scheduling, impressions and clicks counted without cookies |
| Comments, messages | Moderation queue; contact-form inbox |
| Newsletter | Subscriber list, CSV export, and sending through Resend (only when configured: nothing is faked) |
| Analytics | 7/30/90/365-day views, publishing volume, top articles, categories, writers, reader searches, CSV export |
| Users | Create accounts, assign roles, deactivate (never delete), send password resets |
| Activity log | Who changed what |

### Roles
| Role | Can |
|---|---|
| `super_admin` | Everything, including managing admins and the Facebook connection |
| `admin` | Everything except managing admins and connecting Facebook |
| `editor` | Edit, approve, publish and schedule any article; homepage placement; Facebook sharing; comments; messages; analytics |
| `journalist`, `author` | Write their own articles and submit for review; upload images |
| `social_media` | View articles, share to Facebook, view analytics |

---

## 2. Architecture

```
src/
  app/
    (site)/            public pages (cached with "use cache" + cache tags)
    admin/
      (panel)/         newsroom pages (per-request, behind Suspense)
      _actions/        server actions: every one checks a permission, validates with Zod
      export/          CSV downloads (analytics, subscribers)
      login/
    api/
      admin/media      image upload (sharp validation and conversion)
      auth/callback    Supabase email links (password reset)
      cron             scheduler endpoint (Bearer CRON_SECRET)
      facebook/        login → callback (OAuth), deauthorize, data-deletion
      search/suggest
    go/ad/[id]         counted ad-click redirect (https targets only)
  components/site      public UI        components/admin   newsroom UI
  lib/
    auth.ts roles.ts   who is signed in, what each role may do
    queries.ts         cached public reads (anonymous client, RLS: live articles only)
    facebook/          Graph API client, OAuth, encrypted connection, publishing queue
    crypto.ts          AES-256-GCM for tokens at rest
    validation.ts      Zod schemas shared by forms and server actions
supabase/migrations/   001 → 002 → 003 (additive, idempotent)
tests/                 unit tests
```

**Security model:**
- **Three layers.** Permissions are checked in the UI, again in every server action (`requirePermission`), and again in Postgres (RLS policies plus triggers such as `news_guard`, which enforces the workflow per role).
- **Service-role key.** The Supabase service-role key is used only on the server, after a permission check, for tasks RLS cannot express (Facebook tokens, account creation, rate-limited public forms).
- **Facebook tokens.** Tokens are encrypted with AES-256-GCM and stored in tables that have **no** RLS policies (server-only). They are never sent to the browser or written to logs. Every Graph call is signed with `appsecret_proof`.
- **Public forms.** Contact, comments and newsletter forms use a honeypot, a signed timing token, a daily-salted IP hash (no raw IPs are stored) and database rate limits.
- **Admin pages.** They send `no-store` and `noindex` headers. Security headers (HSTS, `nosniff`, `SAMEORIGIN`, Referrer-Policy) apply site-wide.

**Facebook failures never block the website.** The article is saved and published first. The Facebook share is a separate record:
- One record per article, claimed atomically, so an article is never posted twice.
- A timed-out request is marked *failed* and **never retried automatically**, because the post may already exist. A person checks the Page and then presses Retry.
- A database trigger stops the Facebook-to-site webhook (if you use one) from re-importing posts this site created.

---

## 3. Database migrations (run in order, with a backup)

The live database already has `news`, `categories` and `newsletter_subscribers`. The migrations add to them and keep the legacy columns in sync, so the old site keeps working during the switch.

### Before you start: back up and inspect
1. **Back up:** Supabase Dashboard → **Database → Backups** (paid plans), *or* run:
   ```bash
   pg_dump "postgresql://postgres:<password>@db.<project>.supabase.co:5432/postgres" \
     --schema=public --no-owner -Fc -f nagarkot-backup-$(date +%F).dump
   ```
   Keep this file safe. It contains all articles.
2. **Inspect** (SQL Editor) and note the numbers so you can compare afterwards:
   ```sql
   select count(*) from news;  select count(*) from categories;  select count(*) from newsletter_subscribers;
   select count(*) filter (where published_at is null) as no_date from news;
   ```

### Run
In **SQL Editor**, paste and run each file **in order**. Each runs in one transaction (all or nothing) and can be re-run safely.

| File | Adds |
|---|---|
| `001_cms_upgrade.sql` | profiles and roles, workflow columns on `news` (slug, status, SEO, flags…), tags, revisions, media, ads, settings, Facebook tables, activity log, daily view and search counters, analytics functions, RLS, storage bucket policies |
| `002_newsroom_features.sql` | slug history and redirects, comments, contact messages, rate limits, ad impressions and clicks, newsletter unsubscribe tokens and issues, Facebook echo guard, `analytics_facebook` |
| `003_admin_analytics.sql` | `analytics_top_articles` (read-only) |

Afterwards, re-run the counts from step 2: the numbers must match. Existing articles become `published` with their original dates and each gets a slug (`headline-123`). Old links such as `/news/123` and `/article.html?id=123` redirect permanently to the new address.

---

## 4. Environment variables

The full list with descriptions is in [`.env.example`](.env.example). Copy it to `.env.local` for development, and set the same names in your host for production. **Never commit real values.**

| Name | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | yes | `https://nagarkotnetwork.com`, used in links, sitemaps and Facebook posts |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase → Project settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | **Server only.** Facebook, user creation, contact and comment forms |
| `TOKEN_ENCRYPTION_KEY` | yes | 32 random bytes, base64: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
| `CRON_SECRET` | yes | Long random string protecting `/api/cron` |
| `META_APP_ID`, `META_APP_SECRET`, `META_LOGIN_CONFIGURATION_ID`, `META_REDIRECT_URI` | for Facebook | See section 6 |
| `FACEBOOK_GRAPH_API_VERSION` | optional | e.g. `v24.0`. Use the version shown in your Meta app dashboard |
| `RESEND_API_KEY`, `NEWSLETTER_FROM` | optional | Newsletter sending. Without them, sending is disabled (signups still work) |
| `FORM_SECRET`, `WEATHER_*`, `NEXT_PUBLIC_YOUTUBE_URL`, `NEXT_PUBLIC_INSTAGRAM_URL`, `NEXT_PUBLIC_META_APP_ID` | optional | |

> **Deprecated:** `FB_PAGE_ID` and `FB_PAGE_ACCESS_TOKEN` from the old site are no longer read. The Page is now connected from the admin with Facebook Login for Business. Remove them from the host once Facebook is reconnected.

The admin's **Settings** page shows which variables are present (never their values).

---

## 5. First administrator

1. Supabase → **Authentication → Users → Add user** (email and password), or use an existing login.
2. SQL Editor (use **your** email):
   ```sql
   insert into public.profiles (id, full_name, slug, role)
   select id, 'Your Name', 'your-name', 'super_admin' from auth.users where email = 'you@example.com'
   on conflict (id) do update set role = 'super_admin', is_active = true;
   ```
3. **Authentication → Sign In / Providers → Email:** turn **off** "Allow new users to sign up". Staff accounts are created from **Admin → Users & roles**.
4. **Authentication → URL Configuration:** Site URL `https://nagarkotnetwork.com`. Add `https://nagarkotnetwork.com/api/auth/callback` to Redirect URLs (needed for password-reset emails).

Existing admin accounts are kept. Accounts that exist in Auth but have no role are listed under **Users & roles → Logins without newsroom access**, where you can give them a role.

---

## 6. Facebook Page publishing (Meta setup)

1. <https://developers.facebook.com> → **My Apps → Create app** → type **Business**. Link it to the business that owns the Nagarkot Network Page.
2. Add the product **Facebook Login for Business**, then:
   - **Configurations → Create configuration** → login variation *General*, token type **User access token**, assets **Pages**. Request the permissions `pages_show_list`, `pages_read_engagement` and `pages_manage_posts`. Copy the configuration ID to `META_LOGIN_CONFIGURATION_ID`.
   - **Settings → Valid OAuth Redirect URIs:** `https://nagarkotnetwork.com/api/facebook/callback` (must equal `META_REDIRECT_URI`).
3. **App settings → Basic:** copy App ID and App Secret to `META_APP_ID` and `META_APP_SECRET`. Set:
   - Privacy Policy URL: `https://nagarkotnetwork.com/privacy-policy`
   - Terms URL: `https://nagarkotnetwork.com/terms`
   - User data deletion → *Data deletion callback URL:* `https://nagarkotnetwork.com/api/facebook/data-deletion`
   - Facebook Login → Settings → *Deauthorize callback URL:* `https://nagarkotnetwork.com/api/facebook/deauthorize`
4. Deploy with the variables set. As a **super admin**, open **Admin → Settings → Social media → Connect Facebook Page**, approve in the Facebook dialog (choose the Nagarkot Network Page), then pick the Page. Press **Test connection**: it only reads the Page name and never posts.

**Development mode and App Review.** While the app is in *Development* mode, only people with a role on the app can connect, and posts may be visible only to them. To publish publicly:
- complete **Business Verification**;
- submit the three permissions above for **App Review** (with a screencast of connecting and sharing);
- switch the app to **Live**.

The site does not try to work around these restrictions. If App Review is pending, sharing may fail or be limited, and the admin shows Facebook's error as returned.

**Disconnect** deletes the stored token. To also remove the app's access on Facebook: Facebook → Settings → Business integrations.

---

## 7. Scheduler (cron)

Scheduled articles become visible on the site **at their time** without any job (the read rules check `published_at`). The scheduler:
- tidies their status to `published` and refreshes the cache;
- posts Facebook shares that were set for later or for "when the article goes live".

Call it every 1–5 minutes:
```
GET https://nagarkotnetwork.com/api/cron
Authorization: Bearer <CRON_SECRET>
```
Options:
- **cron-job.org** (free): new job, URL above, every 5 minutes, custom header `Authorization: Bearer …`.
- **Supabase pg_cron + pg_net:**
  ```sql
  select cron.schedule('nagarkot-cron', '*/5 * * * *', $$
    select net.http_get(url := 'https://nagarkotnetwork.com/api/cron',
                        headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>'))
  $$);
  ```
- **Vercel Cron** (Pro plan for per-minute schedules): add a `vercel.json` cron for `/api/cron`, and set `CRON_SECRET` in Vercel (Vercel sends it as the Bearer token automatically).

As a safety net, opening the admin dashboard also processes due Facebook shares.

---

## 8. Deployment

Works on any Node 20+ host that runs Next.js (Vercel recommended).
1. Import the repository, framework *Next.js*, build `npm run build`.
2. Set the environment variables (section 4). **Do not overwrite existing production values blindly.** Compare names first: the old site's Supabase URL and anon key stay the same.
3. Run the migrations (section 3) **before** switching the domain to the new build.
4. Point `nagarkotnetwork.com` at the deployment. The old site's service worker is unregistered automatically by `public/sw.js`, and old `.html` URLs redirect.
5. Set up the scheduler (section 7), then connect Facebook (section 6).
6. Submit `https://nagarkotnetwork.com/sitemap.xml` and `/news-sitemap.xml` in Google Search Console.

---

## 9. Development & testing

```bash
npm install
cp .env.example .env.local   # fill in values (a Supabase staging project is recommended)
npm run dev                  # http://localhost:3000
npm run typecheck            # next typegen + tsc
npm run lint
npm test                     # vitest
npm run test:node            # the same tests on Node's built-in runner (no native bundler needed)
npm run build
```
`test:node` exists because some Windows machines block vitest's native bundler binary through Application Control. It runs the identical test files.

See [TESTING.md](TESTING.md) for what was verified and how.

---

## 10. Operations notes

- **Content to review.** The About, Editorial Policy, Advertise, Privacy, Terms and Data Deletion texts are written from the details the site already published (registrations, editor and chairman names, contact). An editor or legal adviser should review them before launch, and update them whenever practices change. No registration numbers, addresses or certifications were invented.
- **View counts** come only from real article page views (one per page load, stored as daily totals with no personal data). Counts before the upgrade are kept as they were.
- **Deleting.** Articles can be archived (hidden) by editors. Only admins can delete permanently. Users are deactivated, never deleted, so bylines stay intact.
- **Rotating secrets.** `CRON_SECRET` and `FORM_SECRET` can be changed at any time. Changing `TOKEN_ENCRYPTION_KEY` makes the stored Facebook token unreadable: the connection shows "needs reconnecting", so reconnect.
