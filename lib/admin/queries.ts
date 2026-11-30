import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { Status } from "@/lib/db/schema";

const { entries, entryCategories, entryTags } = schema;

export type ListedEntry = {
  id: number;
  type: "post" | "page";
  slug: string;
  title: string;
  status: Status;
  publishedAt: Date | null;
  updatedAt: Date;
  authorId: string | null;
  authorName: string | null;
  focusKeyword: string;
  seoScore: number | null;
  categories: string[];
  tags: string[];
};

export async function listEntries(opts: {
  type: "post" | "page";
  status?: string;
  search?: string;
  category?: string;
  tag?: string;
  authorId?: string;
  orderBy?: string;
  order?: "asc" | "desc";
}) {
  const conds = [eq(entries.type, opts.type)];
  if (opts.status && opts.status !== "all") conds.push(eq(entries.status, opts.status as Status));
  else conds.push(ne(entries.status, "trash"));
  if (opts.search) conds.push(or(ilike(entries.title, `%${opts.search}%`), ilike(entries.slug, `%${opts.search}%`))!);
  if (opts.authorId) conds.push(eq(entries.authorId, opts.authorId));
  if (opts.category)
    conds.push(inArray(entries.id, db().select({ id: entryCategories.entryId }).from(entryCategories).where(eq(entryCategories.categorySlug, opts.category))));
  if (opts.tag)
    conds.push(inArray(entries.id, db().select({ id: entryTags.entryId }).from(entryTags).where(eq(entryTags.tagSlug, opts.tag))));
  const col =
    opts.orderBy === "title" ? entries.title : opts.orderBy === "seo" ? entries.seoScore : opts.orderBy === "modified" ? entries.updatedAt : entries.publishedAt;
  const rows = await db()
    .select({
      id: entries.id, type: entries.type, slug: entries.slug, title: entries.title, status: entries.status,
      publishedAt: entries.publishedAt, updatedAt: entries.updatedAt, authorId: entries.authorId,
      authorName: schema.user.name, focusKeyword: entries.focusKeyword, seoScore: entries.seoScore,
    })
    .from(entries)
    .leftJoin(schema.user, eq(schema.user.id, entries.authorId))
    .where(and(...conds))
    .orderBy(opts.order === "asc" ? sql`${col} asc nulls first` : sql`${col} desc nulls last`, desc(entries.id));
  const ids = rows.map((r) => r.id);
  const [cats, tgs] = ids.length
    ? await Promise.all([
        db().select().from(entryCategories).where(inArray(entryCategories.entryId, ids)).orderBy(asc(entryCategories.position)),
        db().select().from(entryTags).where(inArray(entryTags.entryId, ids)),
      ])
    : [[], []];
  return rows.map<ListedEntry>((r) => ({
    ...r,
    categories: cats.filter((c) => c.entryId === r.id).map((c) => c.categorySlug),
    tags: tgs.filter((t) => t.entryId === r.id).map((t) => t.tagSlug),
  }));
}

export async function statusCounts(type: "post" | "page", authorId?: string) {
  const rows = await db()
    .select({ status: entries.status, n: count() })
    .from(entries)
    .where(authorId ? and(eq(entries.type, type), eq(entries.authorId, authorId)) : eq(entries.type, type))
    .groupBy(entries.status);
  const out: Record<string, number> = { all: 0 };
  for (const r of rows) {
    out[r.status] = r.n;
    if (r.status !== "trash") out.all += r.n;
  }
  return out;
}

export async function getEntryById(id: number) {
  const [row] = await db().select().from(entries).where(eq(entries.id, id));
  if (!row) return null;
  const [cats, tgs] = await Promise.all([
    db().select().from(entryCategories).where(eq(entryCategories.entryId, id)).orderBy(asc(entryCategories.position)),
    db().select({ slug: schema.tags.slug, name: schema.tags.name }).from(entryTags).innerJoin(schema.tags, eq(schema.tags.slug, entryTags.tagSlug)).where(eq(entryTags.entryId, id)),
  ]);
  return { ...row, categories: cats.map((c) => c.categorySlug), tags: tgs };
}
export type FullEntry = NonNullable<Awaited<ReturnType<typeof getEntryById>>>;

export async function listCategories() {
  const rows = await db()
    .select({
      slug: schema.categories.slug, name: schema.categories.name, description: schema.categories.description,
      parent: schema.categories.parent, count: sql<number>`(select count(*)::int from entry_categories ec join entries e on e.id = ec.entry_id where ec.category_slug = ${schema.categories.slug} and e.status <> 'trash')`,
    })
    .from(schema.categories)
    .orderBy(asc(schema.categories.name));
  return rows;
}

export async function listTags() {
  return db()
    .select({
      slug: schema.tags.slug, name: schema.tags.name, description: schema.tags.description,
      count: sql<number>`(select count(*)::int from entry_tags et join entries e on e.id = et.entry_id where et.tag_slug = ${schema.tags.slug} and e.status <> 'trash')`,
    })
    .from(schema.tags)
    .orderBy(asc(schema.tags.name));
}

export async function listMedia(search?: string) {
  return db()
    .select()
    .from(schema.media)
    .where(search ? or(ilike(schema.media.filename, `%${search}%`), ilike(schema.media.title, `%${search}%`), ilike(schema.media.alt, `%${search}%`)) : undefined)
    .orderBy(desc(schema.media.uploadedAt), desc(schema.media.id));
}
export type MediaItem = Awaited<ReturnType<typeof listMedia>>[number];

export async function listUsers() {
  return db()
    .select({
      id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.user.role, createdAt: schema.user.createdAt,
      posts: sql<number>`(select count(*)::int from entries e where e.author_id = ${schema.user.id} and e.type = 'post' and e.status <> 'trash')`,
    })
    .from(schema.user)
    .orderBy(asc(schema.user.name));
}

export async function listRevisions(entryId: number) {
  return db()
    .select({
      id: schema.revisions.id, kind: schema.revisions.kind, title: schema.revisions.title, html: schema.revisions.html,
      excerpt: schema.revisions.excerpt, seoTitle: schema.revisions.seoTitle, seoDescription: schema.revisions.seoDescription,
      focusKeyword: schema.revisions.focusKeyword, createdAt: schema.revisions.createdAt, authorId: schema.revisions.authorId,
      authorName: schema.user.name,
    })
    .from(schema.revisions)
    .leftJoin(schema.user, eq(schema.user.id, schema.revisions.authorId))
    .where(eq(schema.revisions.entryId, entryId))
    .orderBy(desc(schema.revisions.createdAt), desc(schema.revisions.id));
}

export async function listProducts() {
  return db().select().from(schema.affiliateProducts).orderBy(asc(schema.affiliateProducts.name));
}
export type Product = Awaited<ReturnType<typeof listProducts>>[number];

export async function listRedirects() {
  return db().select().from(schema.redirects).orderBy(asc(schema.redirects.source));
}

export async function getOptionValue<T>(key: string, fallback: T): Promise<T> {
  const [row] = await db().select().from(schema.options).where(eq(schema.options.key, key));
  return row ? (row.value as T) : fallback;
}
