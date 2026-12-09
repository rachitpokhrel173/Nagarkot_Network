# नगरकोट नेटवर्क (Nagarkot Network) — Client Handover

**Handover date:** 9 December 2026

## 1. What you are receiving
A Nepali news website with its own newsroom system:
- **Public website:** homepage with lead story, breaking-news ticker, category sections, trending and most-read; article pages with gallery, video, sharing and moderated comments; category, tag, author, latest, video and photo listings; search; contact form; newsletter sign-up; About, Team, Editorial policy, Advertise, Privacy, Terms and Data-deletion pages. Fully responsive (tested from 320 px phones to 1920 px desktops).
- **Newsroom (admin):** writing and editing with autosave and revisions, an editorial workflow (draft → review → approved → scheduled/published → archived), media library, categories, tags, comments, ads, analytics, contact messages, newsletter subscribers, users and roles, activity log, and Facebook Page sharing.
- **Search engines:** sitemaps (including Google News), RSS, structured data, social preview cards.

![Homepage](images/homepage-desktop.png)

| | |
|---|---|
| Website | https://www.nagarkotnetwork.com |
| Newsroom | https://www.nagarkotnetwork.com/admin |
| Code | https://github.com/rachitpokhrel173/Nagarkot_Network (branch `main`) |
| Hosting | Vercel · Database, logins and images: Supabase |

## 2. Documents
| Document | For |
|---|---|
| [ADMIN-USER-GUIDE.md](ADMIN-USER-GUIDE.md) | Everyone using the newsroom: step-by-step instructions for every feature |
| [VIDEO-TUTORIAL-SCRIPT.md](VIDEO-TUTORIAL-SCRIPT.md) | Recording a 15-minute training video |
| [SECURITY-AUDIT.md](SECURITY-AUDIT.md) | Security review, what was fixed, what is still open |
| [PRODUCTION-QA-REPORT.md](PRODUCTION-QA-REPORT.md) | What was tested and the actual results |
| [DEPLOYMENT-GUIDE.md](DEPLOYMENT-GUIDE.md) | Your developer: releases, settings, backups, rollback |

## 3. Signing in
Open the newsroom address and sign in with the email and password given to you **privately** (never by chat or a public post). New accounts must change their temporary password at first sign-in. See the User Guide §1.

## 4. Quick reference (details in the User Guide)
| Task | Where |
|---|---|
| Write news, save a draft, preview, publish, schedule | **Write news** (§4) |
| Choose category and tags; featured image; gallery and video | In the editor (§4.1) |
| Edit, unpublish, archive or delete news | **All news** (§4.3) |
| Upload and manage photos | **Media library** (§5) |
| Approve or reject comments | **Comments** (§7) |
| Advertisements | **Advertisements** (§8) |
| Visitor statistics | **Analytics** (§9) |
| Contact-form messages | **Messages** (§10) |
| Newsletter subscribers | **Newsletter** (§11) |
| Create users and assign roles | **Users & roles** (§12) |
| Connect Facebook / share to Facebook | **Settings → Social media**, then in the editor (§14) |

## 5. Status at handover
| Area | Status |
|---|---|
| Public website, all pages, mobile and desktop | **PASS** (tested) |
| Security hardening in this release (login limits, CSP, upload fix, Facebook error handling) | **FIXED** (tested; see the reports) |
| Admin features, end to end with a real login | **PENDING**: please run the six checks in §7 together with your developer |
| Facebook Page connection and publishing | **BLOCKED**: needs the steps in §8 |
| Newsletter sending | **BLOCKED**: no email provider configured yet (subscriber sign-up works) |
| Scheduled Facebook shares (cron) | **PENDING**: confirm a cron job exists (Deployment Guide §4) |

## 6. Actions for you (in order)
1. **Supabase:** turn off public sign-up (Authentication → Sign In / Providers → "Allow new users to sign up" = off).
2. **Vercel → Domains:** make `nagarkotnetwork.com` the primary domain (today it redirects to `www`, which weakens search-engine signals). See Deployment Guide §5.
3. **Back up the database now** (Deployment Guide §3). The last export predates your current articles.
4. **Cron job** for scheduled Facebook shares (Deployment Guide §4).
5. **Facebook:** §8 below.
6. Optional: newsletter email provider (Resend) and custom SMTP for password-reset emails.
7. Delete the test tag **"a"** (Tags page).

## 7. Acceptance checks with a real login (about 20 minutes)
Do these once together, with a **test article** that is not published publicly until you are happy:
1. Sign in → **Write news** → headline, summary, body, category, a tag, a featured photo from your phone → **Save draft** → **Preview** → **Unpublish/Archive** (or publish, if it is real news).
2. Open the site on a phone → homepage → a category → an article → a share button.
3. Post a comment on an article → **Comments** → **Approve** → it appears; post another → **Reject**.
4. Super Admin → **Users & roles** → create a *Journalist* test account → sign in as it in a private window → confirm it can only save drafts and submit for review → **Deactivate** it.
5. Facebook (after §8) → connect → share the test article → check the post on the Page → delete the post on Facebook if it was only a test.
6. **Newsletter** → **Export CSV**.

## 8. Facebook: what remains
The code is in place and hardened. What's still needed:
1. Vercel has all Facebook variables set; `TOKEN_ENCRYPTION_KEY` has the correct format (the Social media page now flags it if not).
2. Meta app `2981782148868035`: the Valid OAuth Redirect URI exactly equals `META_REDIRECT_URI`.
3. The person connecting is a **Super Admin** on the site **and** has a role on the Meta app (while it is in Development mode) **and** full control of the Nagarkot Network Page.
4. To post publicly for everyone: **Business Verification** and **App Review** for `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, then switch the app to **Live**. I did not switch the app to Live.
5. Earlier, the callback returned HTTP 500. The handler now never crashes: it shows a message and writes `[facebook callback] step=…` to the Vercel logs. Without access to the old logs, the original cause is **not confirmed**. The likeliest cause in the code was an encryption key with the wrong format.

## 9. Security recommendations
- Every person gets their own account; never share passwords. Use long, unique passwords (a password manager helps).
- Give the lowest role that does the job (writers = Journalist/Author).
- **Deactivate** people who leave the same day (it signs them out everywhere).
- Only Super Admins should hold the Facebook connection. Remove ex-staff from the Meta app and the Facebook Page as well.
- Never paste keys or passwords into chat, email or documents. If one leaks, rotate it (Deployment Guide §2).
- Review **Activity log** weekly.

## 10. Backup and maintenance
- **Weekly:** database backup (or enable Supabase's daily backups on a paid plan); check Facebook status on the dashboard; clear the comment queue.
- **Monthly:** review users and roles; `npm audit` and dependency updates by your developer (in a branch, with the checks in the Deployment Guide).
- **Before any database change:** backup, test on a copy, additive changes only.
- **If a release breaks something:** Vercel → Deployments → previous deployment → **Promote to Production**.
