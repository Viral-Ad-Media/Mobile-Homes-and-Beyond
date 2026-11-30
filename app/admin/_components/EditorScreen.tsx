import { and, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { can, canEditEntry } from "@/lib/admin/caps";
import { blobEnabled } from "@/lib/admin/actions/media";
import { listCategories, listTags, type FullEntry } from "@/lib/admin/queries";
import { getSettings, siteInfo } from "@/lib/content";
import { db, schema } from "@/lib/db";
import PostEditor, { type EditorEntry } from "./PostEditor";

/** Loads everything the classic editor needs, for a new or an existing post/page. */
export default async function EditorScreen({ type, entry, message }: { type: "post" | "page"; entry: FullEntry | null; message?: string }) {
  const user = await requireUser(type === "page" ? "edit_pages" : "edit_posts");
  if (entry && !canEditEntry(user.role, user.id, entry)) redirect(`/admin/${type}s/?denied=1`);
  const e = schema.entries;
  const [categories, tags, authors, keywords, settings, blob, autosaveRows, revRows] = await Promise.all([
    listCategories(),
    listTags(),
    db().select({ id: schema.user.id, name: schema.user.name, role: schema.user.role }).from(schema.user),
    db().select({ id: e.id, kw: e.focusKeyword }).from(e).where(ne(e.status, "trash")),
    getSettings(),
    blobEnabled(),
    entry
      ? db().select().from(schema.revisions).where(and(eq(schema.revisions.entryId, entry.id), eq(schema.revisions.kind, "autosave"), eq(schema.revisions.authorId, user.id)))
      : Promise.resolve([]),
    entry
      ? db().select({ id: schema.revisions.id }).from(schema.revisions).where(and(eq(schema.revisions.entryId, entry.id), eq(schema.revisions.kind, "revision")))
      : Promise.resolve([]),
  ]);
  const auto = autosaveRows[0];
  const newerAutosave = auto && entry && auto.createdAt > entry.updatedAt ? auto : null;
  const otherKeywords = keywords
    .filter((k) => k.id !== entry?.id && k.kw)
    .map((k) => k.kw.split(",")[0].trim().toLowerCase())
    .filter(Boolean);

  const ed: EditorEntry = entry
    ? {
        id: entry.id, type: entry.type as "post" | "page", title: entry.title, slug: entry.slug, status: entry.status,
        publishedAt: entry.publishedAt?.toISOString() ?? null, updatedAt: entry.updatedAt.toISOString(),
        html: entry.html, excerpt: entry.excerpt ?? "", seoTitle: entry.seoTitle ?? "", seoDescription: entry.seoDescription ?? "",
        focusKeyword: entry.focusKeyword ?? "", featuredImage: entry.featuredImage ?? "", featuredImageAlt: entry.featuredImageAlt ?? "",
        showToc: entry.showToc ?? true, categories: entry.categories, tags: entry.tags.map((t) => t.name), authorId: entry.authorId,
        canonicalUrl: entry.canonicalUrl ?? "", robotsNoindex: Boolean(entry.robotsNoindex),
      }
    : {
        id: null, type, title: "", slug: "", status: "draft", publishedAt: null, updatedAt: null, html: "", excerpt: "",
        seoTitle: "", seoDescription: "", focusKeyword: "", featuredImage: "", featuredImageAlt: "", showToc: type === "post",
        categories: [], tags: [], authorId: user.id, canonicalUrl: "", robotsNoindex: false,
      };

  return (
    <PostEditor
      key={ed.id ?? "new"}
      entry={ed}
      categories={categories.map((c) => ({ slug: c.slug, name: c.name, parent: c.parent }))}
      allTags={tags.map((t) => t.name)}
      authors={authors.filter((a) => a.role !== "subscriber").map((a) => ({ id: a.id, name: a.name }))}
      canPublish={can(user.role, type === "page" ? "edit_pages" : "publish_posts")}
      canManageCats={can(user.role, "manage_categories")}
      canChangeAuthor={can(user.role, "edit_others_posts")}
      canProducts={can(user.role, "manage_products")}
      blob={blob}
      siteUrl={siteInfo.url}
      siteName={settings.name}
      otherKeywords={otherKeywords}
      autosave={
        newerAutosave
          ? {
              title: newerAutosave.title, html: newerAutosave.html, excerpt: newerAutosave.excerpt ?? "", seoTitle: newerAutosave.seoTitle,
              seoDescription: newerAutosave.seoDescription, focusKeyword: newerAutosave.focusKeyword ?? "", createdAt: newerAutosave.createdAt.toISOString(),
            }
          : null
      }
      revisionCount={revRows.length}
      initialMessage={message}
    />
  );
}
