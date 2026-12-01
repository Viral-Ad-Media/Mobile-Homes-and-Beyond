"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { can, canEditEntry } from "@/lib/admin/caps";
import { RESERVED_SLUGS, SLUG_RE, slugify } from "@/lib/admin/util";
import { db, schema } from "@/lib/db";
import type { Status } from "@/lib/db/schema";
import { plainText, sanitizeBody } from "@/lib/sanitize.mjs";
import { analyzeSeo, parseKeywords } from "@/lib/seo/analyze";
import { siteInfo } from "@/lib/content";

const { entries, entryCategories, entryTags, revisions } = schema;
export type SaveState = { error?: string; saved?: boolean; id?: number; score?: number; message?: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function otherKeywords(excludeId: number | null) {
  const rows = await db()
    .select({ id: entries.id, kw: entries.focusKeyword })
    .from(entries)
    .where(ne(entries.status, "trash"));
  return rows.filter((r) => r.id !== excludeId).map((r) => parseKeywords(r.kw)[0]?.toLowerCase()).filter(Boolean) as string[];
}

export async function scoreEntry(e: {
  id: number | null; title: string; slug: string; html: string; focusKeyword: string; seoTitle: string | null;
  seoDescription: string | null; excerpt: string; featuredImage: string | null; featuredImageAlt: string | null;
}) {
  if (!parseKeywords(e.focusKeyword).length) return null;
  return analyzeSeo({ ...e, siteName: siteInfo.name, siteDomain: siteInfo.url, otherKeywords: await otherKeywords(e.id) }).score;
}

/** Make sure tags exist (by name) and return their slugs. */
async function ensureTags(names: string[]) {
  const slugs: string[] = [];
  for (const name of names.map((n) => plainText(n)).filter(Boolean)) {
    const slug = slugify(name);
    if (!slug) continue;
    await db().insert(schema.tags).values({ slug, name }).onConflictDoNothing();
    if (!slugs.includes(slug)) slugs.push(slug);
  }
  return slugs;
}

async function snapshot(entryId: number, authorId: string, kind: "revision" | "autosave") {
  const [cur] = await db().select().from(entries).where(eq(entries.id, entryId));
  if (!cur) return;
  await db().insert(revisions).values({
    entryId, kind, authorId, title: cur.title, html: cur.html, excerpt: cur.excerpt,
    seoTitle: cur.seoTitle, seoDescription: cur.seoDescription, focusKeyword: cur.focusKeyword,
  });
}

function revalidateEntry(slug: string, oldSlug?: string | null) {
  revalidatePath("/", "layout");
  revalidatePath(`/${slug}/`);
  if (oldSlug && oldSlug !== slug) revalidatePath(`/${oldSlug}/`);
}

export async function saveEntry(_prev: SaveState, form: FormData): Promise<SaveState> {
  const user = await requireUser("edit_posts");
  const id = Number(form.get("id")) || null;
  const type = str(form, "type") === "page" ? "page" : "post";
  const intent = str(form, "intent"); // publish | draft | update | pending
  const title = plainText(str(form, "title"));
  let slug = str(form, "slug").toLowerCase() || slugify(title);
  const visibility = str(form, "visibility"); // public | private
  const dateStr = str(form, "publishedAt");
  const date = dateStr ? new Date(dateStr) : new Date();

  if (type === "page" && !can(user.role, "edit_pages")) return { error: "You are not allowed to edit pages." };
  if (!title) return { error: "Please enter a title." };
  slug = slugify(slug);
  if (!SLUG_RE.test(slug)) return { error: "The permalink can only use lowercase letters, numbers and hyphens." };
  if (RESERVED_SLUGS.has(slug)) return { error: `"${slug}" is reserved.` };

  let existing: typeof entries.$inferSelect | undefined;
  if (id) {
    [existing] = await db().select().from(entries).where(eq(entries.id, id));
    if (!existing) return { error: "This item no longer exists." };
    if (!canEditEntry(user.role, user.id, existing)) return { error: "You are not allowed to edit this item." };
  }

  const canPublish = type === "page" ? can(user.role, "edit_pages") : can(user.role, "publish_posts");
  const future = date.getTime() > Date.now() + 60_000;
  let status: Status;
  if (intent === "draft") status = "draft";
  else if (!canPublish) status = "pending"; // contributors submit for review
  else if (visibility === "private") status = "private";
  else status = future ? "future" : "published";

  const clash = await db().select({ id: entries.id }).from(entries).where(eq(entries.slug, slug));
  if (clash.length && clash[0].id !== id) return { error: `Another post or page already uses /${slug}/.` };
  const catClash = await db().select({ slug: schema.categories.slug }).from(schema.categories).where(eq(schema.categories.slug, slug));
  if (catClash.length) return { error: `/${slug}/ is already a category URL.` };

  const values = {
    type: type as "post" | "page",
    slug,
    title,
    status,
    publishedAt: date,
    updatedAt: new Date(),
    featuredImage: str(form, "featuredImage") || null,
    featuredImageAlt: plainText(str(form, "featuredImageAlt")) || null,
    excerpt: plainText(str(form, "excerpt")),
    html: sanitizeBody(String(form.get("html") ?? "")),
    seoTitle: plainText(str(form, "seoTitle")) || null,
    seoDescription: plainText(str(form, "seoDescription")) || null,
    focusKeyword: parseKeywords(plainText(str(form, "focusKeyword"))).join(","),
    showToc: form.get("showToc") === "on",
    canonicalUrl: str(form, "canonicalUrl") || null,
    robotsNoindex: form.get("robotsNoindex") === "on",
    authorId: can(user.role, "edit_others_posts") && str(form, "authorId") ? str(form, "authorId") : existing?.authorId ?? user.id,
  };
  const seoScore = await scoreEntry({ id, ...values });

  let entryId = id;
  if (id && existing) {
    const changed = existing.html !== values.html || existing.title !== values.title || existing.excerpt !== values.excerpt;
    if (changed) await snapshot(id, user.id, "revision");
    await db().update(entries).set({ ...values, seoScore }).where(eq(entries.id, id));
  } else {
    const [row] = await db().insert(entries).values({ ...values, seoScore }).returning({ id: entries.id });
    entryId = row.id;
  }
  // categories (posts only) and tags
  await db().delete(entryCategories).where(eq(entryCategories.entryId, entryId!));
  const categories = form.getAll("categories").map(String).filter(Boolean);
  if (type === "post") {
    if (categories.length)
      await db().insert(entryCategories).values(categories.map((c, i) => ({ entryId: entryId!, categorySlug: c, position: i })));
  }
  await db().delete(entryTags).where(eq(entryTags.entryId, entryId!));
  if (type === "post") {
    const tagSlugs = await ensureTags(str(form, "tags").split(","));
    if (tagSlugs.length) await db().insert(entryTags).values(tagSlugs.map((t) => ({ entryId: entryId!, tagSlug: t })));
  }
  // a fresh save supersedes this user's autosave
  await db().delete(revisions).where(and(eq(revisions.entryId, entryId!), eq(revisions.kind, "autosave"), eq(revisions.authorId, user.id)));

  revalidateEntry(slug, existing?.slug);
  revalidatePath("/admin", "layout");
  const message =
    status === "published" ? (existing?.status === "published" ? `${type === "page" ? "Page" : "Post"} updated.` : `${type === "page" ? "Page" : "Post"} published.`)
    : status === "future" ? `${type === "page" ? "Page" : "Post"} scheduled.`
    : status === "pending" ? "Submitted for review."
    : status === "private" ? "Privately published."
    : "Draft saved.";
  if (!id) redirect(`/admin/post/${entryId}/?message=${encodeURIComponent(message)}`);
  return { saved: true, id: entryId!, score: seoScore ?? undefined, message };
}

/** Autosave: stores a copy without touching the live post. New posts become drafts. */
export async function autosaveEntry(data: {
  id: number | null; type: "post" | "page"; title: string; html: string; excerpt: string;
  seoTitle: string; seoDescription: string; focusKeyword: string;
}): Promise<{ id: number | null; at: string; error?: string }> {
  const user = await requireUser("edit_posts");
  const title = plainText(data.title);
  const html = sanitizeBody(data.html);
  if (!data.id) {
    if (!title && !html.trim()) return { id: null, at: new Date().toISOString() };
    let slug = slugify(title) || `draft-${Date.now()}`;
    const taken = await db().select({ id: entries.id }).from(entries).where(eq(entries.slug, slug));
    if (taken.length) slug = `${slug}-${Date.now().toString(36)}`;
    const [row] = await db()
      .insert(entries)
      .values({ type: data.type, slug, title: title || "(no title)", status: "draft", html, excerpt: plainText(data.excerpt), authorId: user.id, publishedAt: new Date(), focusKeyword: data.focusKeyword })
      .returning({ id: entries.id });
    return { id: row.id, at: new Date().toISOString() };
  }
  const [cur] = await db().select().from(entries).where(eq(entries.id, data.id));
  if (!cur || !canEditEntry(user.role, user.id, cur)) return { id: data.id, at: "", error: "Not allowed" };
  if (cur.status === "draft" && cur.authorId === user.id) {
    // Drafts are saved in place, as WordPress does.
    await db().update(entries).set({ title: title || cur.title, html, excerpt: plainText(data.excerpt), updatedAt: new Date() }).where(eq(entries.id, cur.id));
  } else {
    await db().delete(revisions).where(and(eq(revisions.entryId, cur.id), eq(revisions.kind, "autosave"), eq(revisions.authorId, user.id)));
    await db().insert(revisions).values({
      entryId: cur.id, kind: "autosave", authorId: user.id, title: title || cur.title, html, excerpt: plainText(data.excerpt),
      seoTitle: plainText(data.seoTitle) || null, seoDescription: plainText(data.seoDescription) || null, focusKeyword: data.focusKeyword,
    });
  }
  return { id: cur.id, at: new Date().toISOString() };
}

export async function restoreRevision(form: FormData) {
  const user = await requireUser("edit_posts");
  const revId = Number(form.get("revision"));
  const [rev] = await db().select().from(revisions).where(eq(revisions.id, revId));
  if (!rev) return;
  const [cur] = await db().select().from(entries).where(eq(entries.id, rev.entryId));
  if (!cur || !canEditEntry(user.role, user.id, cur)) return;
  await snapshot(cur.id, user.id, "revision");
  await db()
    .update(entries)
    .set({ title: rev.title, html: rev.html, excerpt: rev.excerpt, seoTitle: rev.seoTitle, seoDescription: rev.seoDescription, focusKeyword: rev.focusKeyword, updatedAt: new Date() })
    .where(eq(entries.id, cur.id));
  const score = await scoreEntry({ ...cur, ...rev, id: cur.id, excerpt: rev.excerpt });
  await db().update(entries).set({ seoScore: score }).where(eq(entries.id, cur.id));
  revalidateEntry(cur.slug);
  redirect(`/admin/post/${cur.id}/?message=${encodeURIComponent("Post restored to revision from " + rev.createdAt.toLocaleString("en-US"))}`);
}

async function editable(ids: number[], userId: string, role: Parameters<typeof canEditEntry>[0]) {
  if (!ids.length) return [];
  const rows = await db().select().from(entries).where(inArray(entries.id, ids));
  return rows.filter((r) => canEditEntry(role, userId, r));
}

/** Row and bulk actions from the Posts/Pages list. */
export async function bulkEntries(form: FormData) {
  const user = await requireUser("edit_posts");
  const action = str(form, "bulk") || str(form, "action");
  const ids = form.getAll("ids").map(Number).filter(Boolean);
  const back = str(form, "back") || "/admin/posts/";
  const rows = await editable(ids, user.id, user.role);
  const rowIds = rows.map((r) => r.id);
  let msg = "";
  if (rowIds.length) {
    if (action === "trash") {
      await db().update(entries).set({ status: "trash", updatedAt: new Date() }).where(inArray(entries.id, rowIds));
      msg = `${rowIds.length} item${rowIds.length > 1 ? "s" : ""} moved to the Trash.`;
    } else if (action === "restore") {
      await db().update(entries).set({ status: "draft", updatedAt: new Date() }).where(inArray(entries.id, rowIds));
      msg = `${rowIds.length} item${rowIds.length > 1 ? "s" : ""} restored from the Trash.`;
    } else if (action === "delete") {
      await db().delete(entries).where(and(inArray(entries.id, rowIds), eq(entries.status, "trash")));
      msg = `${rowIds.length} item${rowIds.length > 1 ? "s" : ""} permanently deleted.`;
    } else if (action === "edit") {
      // Bulk edit: status, add categories, add tags, toggle TOC
      const status = str(form, "bulkStatus");
      const set: Partial<typeof entries.$inferInsert> = { updatedAt: new Date() };
      if (status && ["published", "draft", "pending", "private"].includes(status)) {
        if (status === "published" && !can(user.role, "publish_posts")) set.status = "pending";
        else set.status = status as Status;
      }
      const toc = str(form, "bulkToc");
      if (toc === "on" || toc === "off") set.showToc = toc === "on";
      await db().update(entries).set(set).where(inArray(entries.id, rowIds));
      const addCats = form.getAll("bulkCategories").map(String).filter(Boolean);
      const removeCats = form.getAll("bulkRemoveCategories").map(String).filter(Boolean);
      const addTags = await ensureTags(str(form, "bulkTags").split(","));
      const posts = rows.filter((r) => r.type === "post").map((r) => r.id);
      for (const pid of posts) {
        if (addCats.length) await db().insert(entryCategories).values(addCats.map((c, i) => ({ entryId: pid, categorySlug: c, position: 10 + i }))).onConflictDoNothing();
        if (addTags.length) await db().insert(entryTags).values(addTags.map((t) => ({ entryId: pid, tagSlug: t }))).onConflictDoNothing();
      }
      if (removeCats.length && posts.length)
        await db().delete(entryCategories).where(and(inArray(entryCategories.entryId, posts), inArray(entryCategories.categorySlug, removeCats)));
      msg = `${rowIds.length} item${rowIds.length > 1 ? "s" : ""} updated.`;
    } else if (action === "rescore") {
      for (const r of rows) {
        const score = await scoreEntry(r);
        await db().update(entries).set({ seoScore: score }).where(eq(entries.id, r.id));
      }
      msg = `SEO score recalculated for ${rowIds.length} item${rowIds.length > 1 ? "s" : ""}.`;
    }
  }
  revalidatePath("/", "layout");
  redirect(`${back}${back.includes("?") ? "&" : "?"}message=${encodeURIComponent(msg || "Nothing to do.")}`);
}

/** Quick Edit from the list table. */
export async function quickEdit(form: FormData) {
  const user = await requireUser("edit_posts");
  const id = Number(form.get("id"));
  const [cur] = await db().select().from(entries).where(eq(entries.id, id));
  const back = str(form, "back") || "/admin/posts/";
  if (!cur || !canEditEntry(user.role, user.id, cur)) redirect(back);
  const title = plainText(str(form, "title")) || cur.title;
  const slug = slugify(str(form, "slug")) || cur.slug;
  const clash = await db().select({ id: entries.id }).from(entries).where(eq(entries.slug, slug));
  if (clash.length && clash[0].id !== id) redirect(`${back}${back.includes("?") ? "&" : "?"}message=${encodeURIComponent(`/${slug}/ is already used.`)}`);
  let status = (str(form, "status") || cur.status) as Status;
  if (status === "published" && !can(user.role, cur.type === "page" ? "edit_pages" : "publish_posts")) status = "pending";
  const date = str(form, "publishedAt");
  await db()
    .update(entries)
    .set({ title, slug, status, publishedAt: date ? new Date(date) : cur.publishedAt, updatedAt: new Date() })
    .where(eq(entries.id, id));
  if (cur.type === "post") {
    await db().delete(entryCategories).where(eq(entryCategories.entryId, id));
    const cats = form.getAll("categories").map(String).filter(Boolean);
    if (cats.length) await db().insert(entryCategories).values(cats.map((c, i) => ({ entryId: id, categorySlug: c, position: i })));
    await db().delete(entryTags).where(eq(entryTags.entryId, id));
    const tags = await ensureTags(str(form, "tags").split(","));
    if (tags.length) await db().insert(entryTags).values(tags.map((t) => ({ entryId: id, tagSlug: t })));
  }
  revalidateEntry(slug, cur.slug);
  redirect(`${back}${back.includes("?") ? "&" : "?"}message=${encodeURIComponent(`“${title}” updated.`)}`);
}

/** Dashboard Quick Draft. */
export async function quickDraft(form: FormData) {
  const user = await requireUser("edit_posts");
  const title = plainText(str(form, "title"));
  const content = plainText(str(form, "content"));
  if (!title && !content) redirect("/admin/");
  let slug = slugify(title) || `draft-${Date.now()}`;
  const taken = await db().select({ id: entries.id }).from(entries).where(eq(entries.slug, slug));
  if (taken.length) slug = `${slug}-${Date.now().toString(36)}`;
  await db().insert(entries).values({
    type: "post", slug, title: title || "(no title)", status: "draft", authorId: user.id, publishedAt: new Date(),
    html: content.split(/\n{2,}/).map((p) => `<p>${p.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!)}</p>`).join(""),
  });
  revalidatePath("/admin", "layout");
  redirect("/admin/?message=Draft+saved.");
}

/** SEO Analyzer → recalculate every score. */
export async function rescoreAll() {
  await requireUser("manage_options");
  const rows = await db().select().from(entries).where(ne(entries.status, "trash"));
  for (const r of rows) await db().update(entries).set({ seoScore: await scoreEntry(r) }).where(eq(entries.id, r.id));
  revalidatePath("/admin", "layout");
  redirect(`/admin/seo/?message=${encodeURIComponent(`Recalculated ${rows.length} scores.`)}`);
}
