// One-time: makes the smaller copies for photos uploaded before copies existed.
//   node --env-file=.env.local scripts/backfill-photo-copies.mjs           preview, changes nothing
//   node --env-file=.env.local scripts/backfill-photo-copies.mjs --write   upload copies
// Only adds new files to storage. Never changes or deletes originals, and never writes to the database.
// With --write it also updates src/lib/photo-backfill.ts; commit and deploy that file so the site uses them.
import { writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { COPY_QUALITY, copyPath, copyWidthsFor } from "../src/lib/photo-copies.ts";

const BUCKET = "news-images";
const write = process.argv.includes("--write");
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
const db = createClient(url, key, { auth: { persistSession: false } });
const bucket = db.storage.from(BUCKET);

const rows = [];
for (let from = 0; ; from += 500) {
  const { data, error } = await db.from("media").select("path").eq("mime_type", "image/webp").order("id").range(from, from + 499);
  if (error) throw error;
  rows.push(...data);
  if (data.length < 500) break;
}
// Newer uploads carry their width in the name and already have copies
const todo = rows.map((r) => r.path).filter((p) => p.endsWith(".webp") && !/-[0-9a-f]{8}-w\d+\.webp$/.test(p));

const done = {};
const totals = { before: 0, small: 0, medium: 0, failed: 0 };
async function handle(path) {
  const { data, error } = await bucket.download(path);
  if (error) throw error;
  const input = Buffer.from(await data.arrayBuffer());
  const { width } = await sharp(input).metadata();
  const sizes = [];
  for (const w of copyWidthsFor(width)) {
    const out = await sharp(input).resize({ width: w }).webp({ quality: COPY_QUALITY }).toBuffer();
    sizes.push(out.length);
    if (write) {
      const up = await bucket.upload(copyPath(path, w), out, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
      // Already there from an earlier run: fine
      if (up.error && !/exists/i.test(up.error.message)) throw up.error;
    }
  }
  if (!sizes.length) return console.log(`skip  ${path} (${width}px, already small)`);
  done[path] = width;
  totals.before += input.length;
  totals.small += sizes[0];
  totals.medium += sizes[1] ?? input.length;
  console.log(`${write ? "done " : "would"} ${path} ${width}px ${kb(input.length)} -> ${sizes.map(kb).join(", ")}`);
}
const kb = (n) => `${Math.round(n / 1024)} KB`;

const queue = [...todo];
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let p; (p = queue.shift()); ) {
    try { await handle(p); } catch (e) { totals.failed++; console.error(`FAIL  ${p}: ${e.message}`); }
  }
}));
console.log(`\n${Object.keys(done).length} photos, ${totals.failed} failed. Originals ${kb(totals.before)}, medium ${kb(totals.medium)}, small ${kb(totals.small)}.`);

if (write) {
  const body = Object.keys(done).sort().map((p) => `  ${JSON.stringify(p)}: ${done[p]},\n`).join("");
  await writeFile(new URL("../src/lib/photo-backfill.ts", import.meta.url),
    `// Written by scripts/backfill-photo-copies.mjs: photos uploaded before copies existed that now have them\n// (storage path -> original width). Do not edit by hand.\nexport const BACKFILLED: Record<string, number> = {\n${body}};\n`);
  console.log("Updated src/lib/photo-backfill.ts. Commit and deploy it.");
} else console.log("Preview only: nothing was uploaded.");
if (totals.failed) process.exitCode = 1;
