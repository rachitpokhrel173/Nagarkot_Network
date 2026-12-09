# नगरकोट नेटवर्क — Newsroom (Admin) User Guide

For editors, journalists, administrators and the social media manager. Everything here describes buttons and pages that exist in the newsroom today. Where a feature needs setup first, the guide says so.

**Admin address:** https://www.nagarkotnetwork.com/admin

![Sign-in page](images/admin-login.png)

---

## 1. Signing in and out
1. Open the admin address. You are taken to **Newsroom sign in**.
2. Enter your email and password and press **Sign in**.
3. **First sign-in with a temporary password:** you are sent to **My profile** and must choose your own password (at least 10 characters) before anything else opens.
4. **Forgot password?** → enter your email → **Send reset link**. The email link opens My profile, where you set a new password.
5. To leave, press **Log out** (bottom of the left menu). Always log out on shared computers.

Too many wrong passwords lock sign-in for that account for 15 minutes. That is a security feature; wait and try again.

## 2. Who can do what
| Role | Can |
|---|---|
| Super Admin | Everything, including managing administrators and connecting the Facebook Page |
| Administrator | Everything except managing administrators and connecting Facebook |
| Editor | Edit, approve, publish and schedule any article; homepage placement; Facebook sharing; comments; messages; analytics; subscribers |
| Journalist / Reporter, Author | Write their own articles, save drafts, **Submit for review**; upload images |
| Social Media Manager | View articles, share to Facebook, view analytics |

Menu items you are not allowed to use are hidden. The server and the database check the same rules again.

## 3. Dashboard
The first page after sign-in shows real numbers: published today, live, drafts, awaiting review, scheduled; article views per day (30 days); views by category; recent articles; the review queue; most read; and the Facebook connection status.

## 4. Writing news
### 4.1 Create an article
1. Left menu → **Write news**.
2. **Headline** (Nepali, required). Optionally an **English headline**. If a very similar headline already exists, a warning appears (to avoid duplicates).
3. **Summary**: one or two sentences, shown on cards and in Facebook posts.
4. Write the body in the editor. The toolbar has headings, bold/italic/underline, lists, quotes, links, alignment, tables, **images from the media library**, and **YouTube** embeds. The word count and reading time update as you type.
5. **Category *** — choose one (required).
6. **Tags** — type a tag and press **Enter**. Use existing tags where possible.
7. **Featured image** — upload or choose from the library. Fill in **Image alt text** (describes the photo for blind readers and Google) and the **Image caption** / photo credit. Use **Replace** or **Remove** to change it.
8. **Photo gallery** (optional) — **Add gallery photo**; each photo can have a caption and alt text and can be reordered (**Move up**).
9. **Video** (optional) — paste a YouTube or Facebook video address.
10. **Placement** (editors and above): **Breaking news** (shown in the red ticker), **Featured (homepage lead)**, **Editor's pick**, **Exclusive**.
11. **Allow reader comments** — on by default; comments are moderated before they appear.
12. **SEO** (optional): **SEO title**, **Meta description**, **Keywords**, **URL slug** (Nepali or English; created automatically from the headline if empty). The Google preview shows how it will look.

### 4.2 Save, preview, publish
- **Save draft** — saves without publishing. Drafts are also **autosaved every 30 seconds** while you write.
- **Preview** — opens the last saved version in a new tab, exactly as readers will see it. (Save first: preview shows the saved text.)
- **Journalists/authors:** **Submit for review** sends it to the editors. After that the writer can no longer change it.
- **Editors and above:**
  - **Publish now** — goes live immediately.
  - **Schedule** — choose a date and time (Nepal time) and press **Schedule**. The article appears automatically at that time.
  - **Update article** — saves changes to an article that is already live.
  - **Unpublish** — takes a live article off the site (it becomes a draft again).

### 4.3 Managing existing articles (All news)
- Filters: all, mine, published, draft, pending, approved, scheduled, archived, breaking, featured; search by headline or author; filter by category.
- Each row's **More actions** menu: **Publish now**, **Unpublish**, **Archive (hide from site)**, **Share to Facebook** / **Retry Facebook share**, duplicate, and (administrators only) **Delete permanently**, which asks for confirmation. **Prefer Archive**: it can be undone; deleting cannot.
- **Bulk action:** tick several rows (**Select all** is available), **Choose action…** (Publish, Unpublish, Archive, Mark/Remove breaking, Mark/Remove featured, Delete permanently) → **Apply**.
- **Revisions:** in the editor, earlier versions are listed; **Restore** brings one back. The current text is kept as a revision too.
- If someone else saved the article after you opened it, saving stops with a warning. Copy your changes, reload, and apply them again. This prevents overwriting each other's work.

## 5. Media library
Left menu → **Media library**.
- Drag photos onto the upload box or click it. JPEG, PNG, WebP, GIF and AVIF are accepted. Each photo is checked, rotated correctly, has its location data (GPS) removed, is resized to at most 2000 px wide and converted to WebP. Very large phone photos (over 4 MB) are reduced in the browser before upload.
- Click a photo to edit its **Alt text**, **Caption / credit** and **Folder**, or **Copy image address**.
- **Search** and **All folders** filter the list; **Load more** shows older files.
- Deleting a photo that an article uses shows a warning (**Delete anyway** would break that article's image).

## 6. Categories and tags
**Categories:** **New category** → Name, Name (English), slug, description, **Accent colour**, SEO title and description, **Show in menu and on the site**, **Show a section on the homepage**. Use **Move up / Move down** to set the menu order. **Delete category** asks where to move its articles first, so no article is left without a category.

**Tags:** **Rename**, **Merge this tag…** (combine duplicates such as two spellings) and **Delete** (removes it from all articles).

> Housekeeping: a test tag called **"a"** currently appears in the homepage Trending strip. Rename or delete it.

## 7. Comments
Left menu → **Comments**. New comments wait here. For each one: **Approve** (appears on the article), **Reject**, **Spam**, or **Delete** (administrators). Approved comments can be taken down again with **Unpublish**. Select several to act on them together. Administrators can press **Delete all rejected & spam** (the privacy policy promises these are not kept).

## 8. Advertisements
Left menu → **Advertisements** → **New advertisement**: **Ad banner** image (https), **Advertiser name and offer** (title), link, **Alt text**, **Position** (six places on the site), **Order within position**, **Starts (Nepal time)** and **Ends**. Status shows *Scheduled*, *Running* or *Ended*. **Turn off / Turn on** pauses an ad; **Delete advertisement…** removes it. Views, clicks and CTR are counted without cookies.

## 9. Analytics
Left menu → **Analytics**: 7, 30, 90 or 365 days of page views, publishing volume, top articles, categories, writers and what readers searched for. Each table can be downloaded as CSV. Views are counted on article pages only, and no personal data is stored.

## 10. Messages
Left menu → **Messages**: messages from the website's Contact form. Open one to read it; **Mark unread**, **Archive**, or **Delete** (administrators). Reply from your own email program to the sender's address.

## 11. Newsletter
Left menu → **Newsletter**: the subscriber list with search, status and date; **Remove** a subscriber; **Export CSV** downloads the list.

**Sending:** choose up to 15 live articles, write a **Subject**, and press **Send to N subscribers** (asks for confirmation). **Sending is currently switched off** because no email provider is configured. The page says so, and nothing is pretended to be sent. To turn it on, the developer sets `RESEND_API_KEY` and `NEWSLETTER_FROM` (a verified sender domain at resend.com).

## 12. Users and roles (Super Admin / Administrator)
Left menu → **Users & roles**.
- **Create a user:** Full name, email, **Role**, **Temporary password** (**Suggest one** generates a strong one) → **Create account**. Give the password to the person privately; they must change it at first sign-in.
- Change a person's **Role** from the list. Administrators can't create or change administrators; only a Super Admin can.
- **Deactivate** signs the person out everywhere and blocks sign-in (accounts are never deleted, so their articles keep their author). **Reactivate** restores access.
- **Send reset link** emails a password-reset link.
- **Team page** shows or hides the person on the public Team page.
- **Logins without newsroom access** lists logins that have no role yet; **Give access** assigns one.

## 13. Activity log
Left menu → **Activity log**: who created, edited, published, deleted or shared what, and when. Administrators see everyone's activity; others see their own.

## 14. Facebook
### 14.1 Connect the Page (Super Admin, once)
Left menu → **Settings** → **Social media** → **Connect Facebook Page** → sign in on facebook.com, allow the permissions, choose **Nagarkot Network** → back on the site, pick the Page. Then press **Test connection** (it only reads the Page name; it never posts). **Reconnect / change Page** repeats this; **Disconnect** deletes the stored access.

> Status at handover: **not yet verified.** The Meta app may still be in Development mode; see CLIENT-HANDOVER §8.

### 14.2 Share an article
In the editor, tick **Share to the Facebook Page**, then choose:
- **When:** **Immediately on publish**, **When the article goes live** (for scheduled articles), or **At a later time**.
- **Post as:** **Link with preview card** (Facebook shows the article's photo, headline and summary) or **Photo post (featured image)** with the caption.
- Edit the caption if you like (headline, summary, link and hashtags are filled in for you).

The website article is **always published first**. If Facebook fails, the article stays live and the error is shown. Each article can be shared **only once** (duplicate protection).

### 14.3 Facebook publishing log
Left menu → **Facebook publishing**: every share with status (Pending, Publishing, Published, Failed), attempts and time. **Retry** a failed share **only after checking the Facebook Page** (if Facebook timed out, the post may already exist). **Cancel** removes a pending share.

### 14.4 Caption defaults
**Settings** → Facebook: **Opening line**, default **Hashtags**, and **Default post type**.

## 15. My profile
Name, **Designation**, **Short bio**, **Profile photo**, Facebook / X / Website links, **Show me on the Team page**, and **New password** / **Repeat new password**.

## 16. Troubleshooting
| Problem | What to do |
|---|---|
| "Too many sign-in attempts" | Wait 15 minutes. Use **Forgot password?** if unsure of the password. |
| Reset email doesn't arrive | Check spam. Supabase's built-in mailer sends very few emails per hour; ask the developer to configure SMTP. |
| "You can only edit your own articles" / "with the editors" | Writers can only change their own drafts before review. Ask an editor. |
| "Someone else saved this article…" | Copy your text, reload the page, apply your changes again. |
| Image won't upload | Use JPEG/PNG/WebP under 10 MB. iPhone HEIC photos: export as JPEG first. |
| Article not on the homepage yet | Pages refresh about a minute after saving. Check its status is Published and the time is not in the future. |
| Facebook: "needs reconnecting" | Super Admin: Settings → Social media → **Reconnect / change Page**. |
| Facebook share failed | Read the error in **Facebook publishing**. Check the Page, then **Retry**. |
| Newsletter can't send | Not configured yet (see §11). |
