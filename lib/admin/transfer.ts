import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { plainText, sanitizeBody } from "@/lib/sanitize.mjs";
import { slugify } from "@/lib/admin/util";

/* ---------------- Export ---------------- */

export async function exportJson(content: "all" | "post" | "page") {
  const all = await db().select().from(schema.entries);
  const ents = all.filter((e) => e.status !== "trash" && (content === "all" || e.type === content));
  const [cats, tags, ec, et, media, products, redirects, options] = await Promise.all([
    db().select().from(schema.categories),
    db().select().from(schema.tags),
    db().select().from(schema.entryCategories),
    db().select().from(schema.entryTags),
    db().select().from(schema.media),
    db().select().from(schema.affiliateProducts),
    db().select().from(schema.redirects),
    db().select().from(schema.options),
  ]);
  return {
    format: "mhb-export",
    version: 1,
    exportedAt: new Date().toISOString(),
    categories: cats,
    tags,
    entries: ents.map(({ id, authorId: _a, ...e }) => ({
      ...e,
      categories: ec.filter((x) => x.entryId === id).sort((a, b) => a.position - b.position).map((x) => x.categorySlug),
      tags: et.filter((x) => x.entryId === id).map((x) => x.tagSlug),
    })),
    ...(content === "all" ? { media: media.map(({ id: _i, authorId: _a, ...m }) => m), products: products.map(({ id: _i, ...p }) => p), redirects: redirects.map(({ id: _i, hits: _h, lastHitAt: _l, ...r }) => r), options } : {}),
  };
}

const cdata = (s: string) => `<![CDATA[${String(s ?? "").replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
const esc = (s: string) => String(s ?? "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);

/** WordPress eXtended RSS, importable with WordPress's Tools → Import → WordPress. */
export async function exportWxr(content: "all" | "post" | "page", siteUrl: string, siteName: string) {
  const data = await exportJson(content);
  const statusMap: Record<string, string> = { published: "publish", future: "future", pending: "pending", draft: "draft", private: "private" };
  const items = data.entries.map((e, i) => `
  <item>
    <title>${cdata(e.title)}</title>
    <link>${esc(`${siteUrl}/${e.slug}/`)}</link>
    <pubDate>${e.publishedAt ? new Date(e.publishedAt).toUTCString() : ""}</pubDate>
    <content:encoded>${cdata(e.html)}</content:encoded>
    <excerpt:encoded>${cdata(e.excerpt)}</excerpt:encoded>
    <wp:post_id>${i + 1}</wp:post_id>
    <wp:post_date>${cdata(e.publishedAt ? new Date(e.publishedAt).toISOString().replace("T", " ").slice(0, 19) : "")}</wp:post_date>
    <wp:post_name>${cdata(e.slug)}</wp:post_name>
    <wp:status>${cdata(statusMap[e.status] ?? "draft")}</wp:status>
    <wp:post_type>${cdata(e.type)}</wp:post_type>
${e.categories.map((c) => `    <category domain="category" nicename="${esc(c)}">${cdata(data.categories.find((x) => x.slug === c)?.name ?? c)}</category>`).join("\n")}
${e.tags.map((t) => `    <category domain="post_tag" nicename="${esc(t)}">${cdata(data.tags.find((x) => x.slug === t)?.name ?? t)}</category>`).join("\n")}
    <wp:postmeta><wp:meta_key>rank_math_focus_keyword</wp:meta_key><wp:meta_value>${cdata(e.focusKeyword)}</wp:meta_value></wp:postmeta>
    <wp:postmeta><wp:meta_key>rank_math_title</wp:meta_key><wp:meta_value>${cdata(e.seoTitle ?? "")}</wp:meta_value></wp:postmeta>
    <wp:postmeta><wp:meta_key>rank_math_description</wp:meta_key><wp:meta_value>${cdata(e.seoDescription ?? "")}</wp:meta_value></wp:postmeta>
    <wp:postmeta><wp:meta_key>rank_math_seo_score</wp:meta_key><wp:meta_value>${cdata(String(e.seoScore ?? ""))}</wp:meta_value></wp:postmeta>
  </item>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:excerpt="http://wordpress.org/export/1.2/excerpt/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:wfw="http://wellformedweb.org/CommentAPI/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:wp="http://wordpress.org/export/1.2/">
<channel>
  <title>${esc(siteName)}</title>
  <link>${esc(siteUrl)}</link>
  <wp:wxr_version>1.2</wp:wxr_version>
  <wp:base_site_url>${esc(siteUrl)}</wp:base_site_url>
${data.categories.map((c) => `  <wp:category><wp:category_nicename>${cdata(c.slug)}</wp:category_nicename><wp:category_parent>${cdata(c.parent ?? "")}</wp:category_parent><wp:cat_name>${cdata(c.name)}</wp:cat_name></wp:category>`).join("\n")}
${data.tags.map((t) => `  <wp:tag><wp:tag_slug>${cdata(t.slug)}</wp:tag_slug><wp:tag_name>${cdata(t.name)}</wp:tag_name></wp:tag>`).join("\n")}
${items}
</channel>
</rss>
`;
}

/* ---------------- Import ---------------- */

type ImportEntry = {
  type: "post" | "page"; slug: string; title: string; status: string; publishedAt: string | null; html: string; excerpt: string;
  seoTitle: string | null; seoDescription: string | null; focusKeyword: string; featuredImage?: string | null; featuredImageAlt?: string | null;
  showToc?: boolean; categories: string[]; tags: string[]; categoryNames?: Record<string, string>; tagNames?: Record<string, string>;
};

const unCdata = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
const tag = (xml: string, name: string) => {
  const m = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`));
  return m ? unCdata(m[1]).trim() : "";
};
const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, "&");

/** Reads posts and pages from a WordPress WXR export (never executes anything in it). */
export function parseWxr(xml: string) {
  const categories = [...xml.matchAll(/<wp:category>([\s\S]*?)<\/wp:category>/g)].map((m) => ({
    slug: tag(m[1], "wp:category_nicename"), name: decode(tag(m[1], "wp:cat_name")), parent: tag(m[1], "wp:category_parent") || null,
  }));
  const tags = [...xml.matchAll(/<wp:tag>([\s\S]*?)<\/wp:tag>/g)].map((m) => ({ slug: tag(m[1], "wp:tag_slug"), name: decode(tag(m[1], "wp:tag_name")) }));
  const statusMap: Record<string, string> = { publish: "published", future: "future", pending: "pending", draft: "draft", private: "private" };
  const entries: ImportEntry[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const it = m[1];
    const type = tag(it, "wp:post_type");
    if (type !== "post" && type !== "page") continue;
    const status = statusMap[tag(it, "wp:status")];
    if (!status) continue; // skip trash, auto-draft, inherit
    const meta: Record<string, string> = {};
    for (const pm of it.matchAll(/<wp:postmeta>([\s\S]*?)<\/wp:postmeta>/g)) meta[tag(pm[1], "wp:meta_key")] = tag(pm[1], "wp:meta_value");
    const cats: Record<string, string> = {}, tgs: Record<string, string> = {};
    for (const c of it.matchAll(/<category domain="(category|post_tag)" nicename="([^"]+)">([\s\S]*?)<\/category>/g))
      (c[1] === "category" ? cats : tgs)[decode(c[2])] = decode(unCdata(c[3]));
    const date = tag(it, "wp:post_date");
    entries.push({
      type, status, title: decode(tag(it, "title")) || "(no title)", slug: tag(it, "wp:post_name") || slugify(decode(tag(it, "title"))),
      publishedAt: date && !date.startsWith("0000") ? new Date(date.replace(" ", "T") + "Z").toISOString() : null,
      html: tag(it, "content:encoded").replace(/<!-- \/?wp:[^>]*-->/g, ""),
      excerpt: tag(it, "excerpt:encoded"),
      seoTitle: meta.rank_math_title || null, seoDescription: meta.rank_math_description || null, focusKeyword: meta.rank_math_focus_keyword || "",
      categories: Object.keys(cats).filter((c) => c !== "uncategorized"), tags: Object.keys(tgs), categoryNames: cats, tagNames: tgs,
    });
  }
  return { categories, tags, entries };
}

export async function importData(raw: string, mode: "skip" | "overwrite", authorId: string) {
  const text = raw.trim();
  let data: { categories: { slug: string; name: string; description?: string; parent?: string | null }[]; tags: { slug: string; name: string; description?: string }[]; entries: ImportEntry[]; products?: Record<string, unknown>[]; redirects?: { source: string; destination: string; code: number }[]; media?: Record<string, unknown>[]; options?: { key: string; value: unknown }[] };
  if (text.startsWith("{")) {
    const j = JSON.parse(text);
    if (j.format !== "mhb-export") throw new Error("This JSON file isn't an export from this admin.");
    data = j;
  } else if (text.startsWith("<")) data = parseWxr(text);
  else throw new Error("Upload a .json export from this site or a WordPress .xml (WXR) export.");

  const r = { added: 0, updated: 0, skipped: 0, categories: 0, tags: 0 };
  for (const c of data.categories) {
    if (!c.slug) continue;
    const res = await db().insert(schema.categories).values({ slug: slugify(c.slug), name: plainText(c.name) || c.slug, description: plainText(c.description ?? ""), parent: c.parent || null }).onConflictDoNothing().returning();
    r.categories += res.length;
  }
  for (const t of data.tags) {
    if (!t.slug) continue;
    const res = await db().insert(schema.tags).values({ slug: slugify(t.slug), name: plainText(t.name) || t.slug, description: plainText(t.description ?? "") }).onConflictDoNothing().returning();
    r.tags += res.length;
  }
  for (const e of data.entries) {
    const slug = slugify(e.slug);
    if (!slug) continue;
    // terms referenced by WXR items but not declared at the top
    for (const c of e.categories) await db().insert(schema.categories).values({ slug: slugify(c), name: e.categoryNames?.[c] ?? c }).onConflictDoNothing();
    for (const t of e.tags) await db().insert(schema.tags).values({ slug: slugify(t), name: e.tagNames?.[t] ?? t }).onConflictDoNothing();
    const values = {
      type: e.type === "page" ? ("page" as const) : ("post" as const),
      slug, title: plainText(e.title), status: (["published", "future", "pending", "draft", "private"].includes(e.status) ? e.status : "draft") as "draft",
      publishedAt: e.publishedAt ? new Date(e.publishedAt) : new Date(), updatedAt: new Date(), html: sanitizeBody(e.html ?? ""),
      excerpt: plainText(e.excerpt ?? ""), seoTitle: e.seoTitle ? plainText(e.seoTitle) : null, seoDescription: e.seoDescription ? plainText(e.seoDescription) : null,
      focusKeyword: plainText(e.focusKeyword ?? ""), featuredImage: e.featuredImage ?? null, featuredImageAlt: e.featuredImageAlt ?? null, showToc: e.showToc ?? e.type !== "page",
    };
    const [existing] = await db().select({ id: schema.entries.id }).from(schema.entries).where(eq(schema.entries.slug, slug));
    let id: number;
    if (existing) {
      if (mode === "skip") { r.skipped++; continue; }
      await db().update(schema.entries).set(values).where(eq(schema.entries.id, existing.id));
      id = existing.id; r.updated++;
    } else {
      const [row] = await db().insert(schema.entries).values({ ...values, authorId }).returning({ id: schema.entries.id });
      id = row.id; r.added++;
    }
    await db().delete(schema.entryCategories).where(eq(schema.entryCategories.entryId, id));
    if (e.categories.length) await db().insert(schema.entryCategories).values(e.categories.map((c, i) => ({ entryId: id, categorySlug: slugify(c), position: i }))).onConflictDoNothing();
    await db().delete(schema.entryTags).where(eq(schema.entryTags.entryId, id));
    if (e.tags.length) await db().insert(schema.entryTags).values(e.tags.map((t) => ({ entryId: id, tagSlug: slugify(t) }))).onConflictDoNothing();
  }
  for (const rd of data.redirects ?? []) await db().insert(schema.redirects).values({ source: rd.source, destination: rd.destination, code: rd.code }).onConflictDoNothing();
  return r;
}
