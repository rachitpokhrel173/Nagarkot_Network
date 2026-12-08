# Deploying to cPanel ("Setup Node.js App")

The site runs as a Node.js app (Phusion Passenger) from `/home/nagarkotnet/nagarkot-app`, outside `public_html`.

## Build the upload package (on the PC)
In Git Bash, from the project folder:
```bash
bash scripts/package-cpanel.sh
```
This creates `../deploy/nagarkot-app.zip`. The zip contains:
- the standalone server;
- static files;
- the Linux image library;
- `app.js`, the startup file from `cpanel/app.js`. It loads `.env`, prefers IPv4, and logs a Supabase connection check to `stderr.log`;
- a private `.env` made from `.env.local`, with the public site address.

`NEXT_PUBLIC_*` values are baked in at build time. If you change one, rebuild.

## If sign-in or saving hangs
Open `nagarkot-app/stderr.log` in File Manager and look for the `[startup] Supabase ...` lines. `FAILED` means the hosting server cannot reach Supabase. Ask the host to allow outgoing HTTPS (port 443) to `*.supabase.co`.

## First install (cPanel)
1. **Back up** `public_html`: in File Manager, Select All → Compress → download.
2. In File Manager, create `/home/nagarkotnet/nagarkot-app`, upload the zip there, then **Extract** and delete the zip. Turn on *Settings → Show Hidden Files* to see `.env`.
3. **Move the old site out of the way.** Create `/home/nagarkotnet/old-site` and move everything from `public_html` into it **except** `.well-known` and `cgi-bin`. Otherwise Apache keeps serving the old `index.html`.
4. Open **Setup Node.js App → Create application**:
   - Node.js version: the highest offered (must be **20.9 or newer**)
   - Application mode: **Production**
   - Application root: `nagarkot-app`
   - Application URL: `nagarkotnetwork.com` (leave the path empty)
   - Application startup file: `app.js`
   - Click **Create**. **Do not** click "Run NPM Install": the package already contains everything it needs.
5. Open `https://nagarkotnetwork.com`.

## Updating later
Build a new zip and upload it to `nagarkot-app`. Extract it, overwriting the old files (keep `.env` unless the settings changed). Then press **Restart** in Setup Node.js App.

## Scheduled jobs (Cron Jobs in cPanel), every 5 minutes
```
*/5 * * * * curl -s -H "Authorization: Bearer YOUR_CRON_SECRET" https://nagarkotnetwork.com/api/cron > /dev/null
```
`YOUR_CRON_SECRET` is the `CRON_SECRET` value from `.env`.

## Supabase settings
Supabase → Authentication → **URL Configuration**:
- Site URL: `https://nagarkotnetwork.com`
- Redirect URLs: add `https://nagarkotnetwork.com/api/auth/callback`

These are needed for password-reset emails.
