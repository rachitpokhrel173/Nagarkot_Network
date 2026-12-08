#!/usr/bin/env bash
# Builds the upload package for cPanel "Setup Node.js App": ../deploy/nagarkot-app.zip
# Usage (Git Bash, from the project folder): bash scripts/package-cpanel.sh
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"; OUT="$ROOT/../deploy"; APP="$OUT/nagarkot-app"
SHARP_VERSION="$(node -p "require('./node_modules/sharp/package.json').version")"

npm run build
rm -rf "$APP" "$OUT/nagarkot-app.zip"; mkdir -p "$APP/.next"
cp -r .next/standalone/. "$APP/"
cp -r .next/static "$APP/.next/static"
cp -r public "$APP/public"
cp cpanel/app.js "$APP/app.js"

# Linux image library instead of the Windows one
TMP="$(mktemp -d)"; (cd "$TMP" && echo '{"name":"x","version":"1.0.0"}' > package.json && npm install --no-save --silent --os=linux --cpu=x64 --libc=glibc "sharp@$SHARP_VERSION")
rm -rf "$APP/node_modules/@img/sharp-win32-x64"
cp -r "$TMP/node_modules/@img/sharp-linux-x64" "$TMP/node_modules/@img/sharp-libvips-linux-x64" "$APP/node_modules/@img/"
rm -rf "$TMP"

# Production settings (private): .env.local with the public site address
node -e '
const fs=require("fs");const src=fs.readFileSync(".env.local","utf8").split(/\r?\n/);
const out=["# Production settings for nagarkotnetwork.com. PRIVATE: never put this file inside public_html."];
for(const l of src){ if(/^(SUPABASE_DB_URL|SUPABASE_ACCESS_TOKEN|NODE_ENV)=/.test(l)) continue; out.push(l
  .replace(/^NEXT_PUBLIC_SITE_URL=.*/,"NEXT_PUBLIC_SITE_URL=https://nagarkotnetwork.com")
  .replace(/^META_REDIRECT_URI=.*/,"META_REDIRECT_URI=https://nagarkotnetwork.com/api/facebook/callback")); }
fs.writeFileSync(process.argv[1]+"/.env",out.join("\n"));' "$APP"

# Windows' own tar writes a real zip with / paths (unpacks correctly on Linux)
(cd "$APP" && /c/Windows/System32/tar.exe -a -c -f ../nagarkot-app.zip .env app.js server.js package.json .next node_modules public)
ls -la "$OUT/nagarkot-app.zip"
