#!/usr/bin/env node
/**
 * Create the database tables (db/schema.sql) and load content/site.json
 * into them.
 *
 *   npm run db:setup            create tables, add any pages/posts not yet in the DB
 *   npm run db:setup -- --reset-content
 *                               overwrite DB pages/posts with content/site.json
 *                               (loses edits made in /admin; asks no questions)
 *
 * Runs automatically before `next build` when DATABASE_URL is set, so a fresh
 * Neon database is filled on the first deploy. Existing rows are never changed
 * unless --reset-content is passed, so edits made in /admin survive deploys.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
loadEnvFile(path.join(ROOT, ".env.local"));
loadEnvFile(path.join(ROOT, ".env"));

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("db:setup: DATABASE_URL not set, skipping (the site will use content/site.json).");
  process.exit(0);
}
const reset = process.argv.includes("--reset-content");

const q = await connect(url);

// 1. schema
const schema = fs
  .readFileSync(path.join(ROOT, "db", "schema.sql"), "utf8")
  .replace(/--[^\n]*/g, "")
  .split(";")
  .map((s) => s.trim())
  .filter(Boolean);
for (const stmt of schema) await q(stmt);
console.log(`db:setup: schema ok (${schema.length} statements)`);

// 2. content
const site = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "site.json"), "utf8"));
if (site.entries.every((e) => !e.html)) {
  console.log("db:setup: content/site.json has no article text yet (run npm run import:wp first); not loading it.");
  await q.end?.();
  process.exit(0);
}

for (const c of site.categories) {
  await q(
    `INSERT INTO categories (slug, name, description) VALUES ($1, $2, $3)
     ON CONFLICT (slug) DO ${reset ? "UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description" : "NOTHING"}`,
    [c.slug, c.name, c.description ?? ""],
  );
}

let added = 0, updated = 0;
for (const e of site.entries) {
  const values = [
    e.type, e.slug, e.title, e.date, e.modified ?? e.date ?? new Date().toISOString(),
    e.featuredImage, e.excerpt ?? "", e.html ?? "", e.seoTitle, e.seoDescription,
    e.focusKeyword ?? "", e.seoScore ?? null, e.featuredImageAlt ?? null, e.showToc ?? e.type === "post",
  ];
  const rows = await q(
    `INSERT INTO entries (type, slug, title, published_at, updated_at, featured_image, excerpt, html, seo_title, seo_description,
                          focus_keyword, seo_score, featured_image_alt, show_toc)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     ON CONFLICT (slug) DO ${reset
       ? `UPDATE SET type = EXCLUDED.type, title = EXCLUDED.title, published_at = EXCLUDED.published_at,
          updated_at = EXCLUDED.updated_at, featured_image = EXCLUDED.featured_image, excerpt = EXCLUDED.excerpt,
          html = EXCLUDED.html, seo_title = EXCLUDED.seo_title, seo_description = EXCLUDED.seo_description, status = 'published',
          focus_keyword = EXCLUDED.focus_keyword, seo_score = EXCLUDED.seo_score,
          featured_image_alt = EXCLUDED.featured_image_alt, show_toc = EXCLUDED.show_toc`
       : "NOTHING"}
     RETURNING id, (xmax = 0) AS inserted`,
    values,
  );
  if (!rows.length) continue;
  rows[0].inserted ? added++ : updated++;
  const id = rows[0].id;
  await q(`DELETE FROM entry_categories WHERE entry_id = $1`, [id]);
  for (const [i, slug] of (e.categories ?? []).entries())
    await q(
      `INSERT INTO entry_categories (entry_id, category_slug, position) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [id, slug, i],
    );
}
// 3. media library: the original WordPress uploads (insert-only)
const media = scanUploads(path.join(ROOT, "public", "wp-content", "uploads"), site.entries);
for (const m of media)
  await q(
    `INSERT INTO media (url, filename, mime, size, width, height, alt, title, uploaded_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (url) DO NOTHING`,
    [m.url, m.filename, m.mime, m.size, m.width, m.height, m.alt, m.title, m.uploadedAt],
  );
console.log(`db:setup: media ok (${media.length} files checked)`);

const [{ n }] = await q(`SELECT count(*)::int AS n FROM entries`);
console.log(`db:setup: content ok (${added} added, ${updated} updated, ${n} pages/posts in database)`);
await q.end?.();

// ---------------------------------------------------------------------------
async function connect(url) {
  if (/\.neon\.tech/.test(url)) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    return (text, params = []) => sql.query(text, params);
  }
  const { default: pg } = await import("pg");
  const pool = new pg.Pool({ connectionString: url });
  const fn = async (text, params = []) => (await pool.query(text, params)).rows;
  fn.end = () => pool.end();
  return fn;
}

function scanUploads(dir, entries) {
  if (!fs.existsSync(dir)) return [];
  const alts = new Map();
  for (const e of entries)
    for (const m of (e.html ?? "").matchAll(/<img\b[^>]*src="([^"]+)"[^>]*>/g)) {
      const alt = m[0].match(/alt="([^"]*)"/)?.[1];
      if (alt && !alts.has(m[1])) alts.set(m[1], alt);
    }
  const out = [];
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(jpe?g|png|gif|webp)$/i.test(f.name) && !/-\d+x\d+\.\w+$/.test(f.name)) {
        const url = "/" + path.relative(path.join(ROOT, "public"), p).split(path.sep).join("/");
        const buf = fs.readFileSync(p);
        const dim = imageSize(buf);
        const ym = url.match(/uploads\/(\d{4})\/(\d{2})\//);
        out.push({
          url,
          filename: f.name,
          mime: /\.png$/i.test(f.name) ? "image/png" : /\.gif$/i.test(f.name) ? "image/gif" : /\.webp$/i.test(f.name) ? "image/webp" : "image/jpeg",
          size: buf.length,
          width: dim?.w ?? null,
          height: dim?.h ?? null,
          alt: alts.get(url) ?? "",
          title: f.name.replace(/\.\w+$/, "").replace(/[-_]+/g, " "),
          uploadedAt: ym ? `${ym[1]}-${ym[2]}-01T00:00:00Z` : new Date().toISOString(),
        });
      }
    }
  };
  walk(dir);
  return out;
}

/** Width/height from PNG, GIF, WebP or JPEG headers. */
function imageSize(b) {
  if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.toString("ascii", 0, 3) === "GIF") return { w: b.readUInt16LE(6), h: b.readUInt16LE(8) };
  if (b.toString("ascii", 8, 12) === "WEBP") {
    const kind = b.toString("ascii", 12, 16);
    if (kind === "VP8X") return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (kind === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (kind === "VP8L") { const v = b.readUInt32LE(21); return { w: 1 + (v & 0x3fff), h: 1 + ((v >> 14) & 0x3fff) }; }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker))
        return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
