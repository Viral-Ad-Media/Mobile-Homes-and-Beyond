import "server-only";
import { and, asc, desc, eq, inArray, lte, ne, or } from "drizzle-orm";
import seed from "@/content/site.json";
import { db, hasDatabase, schema } from "@/lib/db";
import type { Status } from "@/lib/db/schema";

/**
 * Content comes from Neon (DATABASE_URL). Without a database (local preview)
 * it falls back to content/site.json, which the WordPress importer writes.
 */

export type Entry = {
  id?: number;
  type: "post" | "page";
  slug: string;
  title: string;
  status?: Status;
  date: string | null;
  modified: string | null;
  categories: string[];
  featuredImage: string | null;
  excerpt: string;
  html: string;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword?: string;
  seoScore?: number | null;
  featuredImageAlt?: string | null;
  showToc?: boolean;
  tags?: string[];
  authorId?: string | null;
  canonicalUrl?: string | null;
  robotsNoindex?: boolean;
};

export type Category = { slug: string; name: string; description: string };

const file = seed as unknown as {
  site: { name: string; tagline: string; url: string };
  categories: Category[];
  entries: (Entry & { images?: string[] })[];
};

/**
 * The public address used in canonical tags, the sitemap and robots.txt.
 * NEXT_PUBLIC_SITE_URL wins when it is set to the real domain. A *.vercel.app
 * address is ignored, because search engines should only ever see the
 * production domain (the vercel.app host also sends a noindex header, see
 * next.config.ts). The address is always https, with no trailing slash.
 */
export function resolveSiteUrl(env = process.env.NEXT_PUBLIC_SITE_URL, fallback = file.site.url) {
  const clean = (v: string) => {
    const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
    const u = new URL(withScheme);
    return `https://${u.host.toLowerCase()}`;
  };
  const candidate = env?.trim();
  if (candidate) {
    try {
      const url = clean(candidate);
      if (!/\.vercel\.app$/.test(new URL(url).host) && !/^(localhost|127\.)/.test(new URL(url).host)) return url;
    } catch {
      // not a URL: fall through to the default
    }
  }
  return clean(fallback);
}

export const siteInfo = {
  ...file.site,
  url: resolveSiteUrl(),
};

const byDate = (a: Entry, b: Entry) => (b.date ?? "").localeCompare(a.date ?? "");
const iso = (d: Date | null) => (d ? d.toISOString() : null);

async function loadEntries(where?: { type?: "post" | "page"; slug?: string; includeDrafts?: boolean }) {
  if (!hasDatabase()) {
    return file.entries
      .filter((e) => (!where?.type || e.type === where.type) && (where?.slug === undefined || e.slug === where.slug))
      .sort(byDate);
  }
  const { entries, entryCategories } = schema;
  const conds = [];
  if (where?.type) conds.push(eq(entries.type, where.type));
  if (where?.slug !== undefined) conds.push(eq(entries.slug, where.slug));
  if (!where?.includeDrafts)
    conds.push(
      or(eq(entries.status, "published"), and(eq(entries.status, "future"), lte(entries.publishedAt, new Date())))!,
    );
  else conds.push(ne(entries.status, "trash"));
  const rows = await db()
    .select()
    .from(entries)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(entries.publishedAt));
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const [links, tagLinks] = await Promise.all([
    db().select().from(entryCategories).where(inArray(entryCategories.entryId, ids)).orderBy(asc(entryCategories.position)),
    db().select().from(schema.entryTags).where(inArray(schema.entryTags.entryId, ids)),
  ]);
  return rows.map<Entry>((r) => ({
    id: r.id,
    type: r.type,
    slug: r.slug,
    title: r.title,
    status: r.status,
    date: iso(r.publishedAt),
    modified: iso(r.updatedAt),
    categories: links.filter((l) => l.entryId === r.id).map((l) => l.categorySlug),
    featuredImage: r.featuredImage,
    excerpt: r.excerpt,
    html: r.html,
    seoTitle: r.seoTitle,
    seoDescription: r.seoDescription,
    focusKeyword: r.focusKeyword,
    seoScore: r.seoScore,
    featuredImageAlt: r.featuredImageAlt,
    showToc: r.showToc,
    tags: tagLinks.filter((l) => l.entryId === r.id).map((l) => l.tagSlug),
    authorId: r.authorId,
    canonicalUrl: r.canonicalUrl,
    robotsNoindex: r.robotsNoindex,
  }));
}

export const getPosts = () => loadEntries({ type: "post" });
export const getPages = () => loadEntries({ type: "page" });

export async function getEntry(slug: string): Promise<Entry | undefined> {
  return (await loadEntries({ slug }))[0];
}

export async function getCategories(): Promise<Category[]> {
  if (!hasDatabase()) return file.categories;
  return db()
    .select({ slug: schema.categories.slug, name: schema.categories.name, description: schema.categories.description })
    .from(schema.categories)
    .orderBy(asc(schema.categories.name));
}

/** A row from the options table (settings, menus, widgets), or the fallback. */
export async function getOption<T>(key: string, fallback: T): Promise<T> {
  if (!hasDatabase()) return fallback;
  try {
    const [row] = await db().select().from(schema.options).where(eq(schema.options.key, key));
    return row ? ({ ...fallback, ...(row.value as object) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export type MenuItem = { label: string; href: string; children?: MenuItem[] };
export const DEFAULT_PRIMARY_MENU: MenuItem[] = [
  { href: "/", label: "Home" },
  {
    href: "/mobile-home-skirting/",
    label: "Mobile Home Skirting",
    children: [
      { href: "/traditional-skirting/", label: "Traditional Skirting" },
      { href: "/rock-skirting/", label: "Rock Skirting" },
      { href: "/premium-skirting/", label: "Premium Skirting" },
    ],
  },
  { href: "/home-financing/", label: "Home Financing" },
  { href: "/blog/", label: "Blog" },
  { href: "/tips/", label: "Tips" },
  { href: "/about-author/", label: "About" },
];

export async function getMenu(location: "primary" | "footer"): Promise<MenuItem[]> {
  const fallback = location === "primary" ? DEFAULT_PRIMARY_MENU : [];
  const v = await getOption<{ items: MenuItem[] }>(`menu:${location}`, { items: fallback });
  return v.items;
}

export type Widget =
  | { type: "about"; title: string; text: string; disclosure: string }
  | { type: "categories"; title: string }
  | { type: "recent"; title: string; count: number }
  | { type: "menu"; title: string }
  | { type: "html"; title: string; html: string };

export const DEFAULT_FOOTER_WIDGETS: Widget[] = [
  {
    type: "about",
    title: "",
    text: "Unbiased reviews, guides and how-tos for mobile home skirting, repairs and financing.",
    disclosure: "As an Amazon Associate we earn from qualifying purchases.",
  },
  { type: "categories", title: "Categories" },
  { type: "recent", title: "Recent posts", count: 5 },
];

export async function getWidgets(area: "footer"): Promise<Widget[]> {
  const v = await getOption<{ items: Widget[] }>(`widgets:${area}`, { items: DEFAULT_FOOTER_WIDGETS });
  return v.items;
}

export type GeneralSettings = { name: string; tagline: string; postsPerPage: number; discourageSearch: boolean };
export async function getSettings(): Promise<GeneralSettings> {
  return getOption<GeneralSettings>("settings:general", {
    name: file.site.name,
    tagline: file.site.tagline,
    postsPerPage: 12,
    discourageSearch: false,
  });
}

export type SeoSettings = { separator: string; defaultImage: string; publisher: string; publisherLogo: string; minScore: number };
export async function getSeoSettings(): Promise<SeoSettings> {
  const s = await getSettings();
  return getOption<SeoSettings>("settings:seo", { separator: "|", defaultImage: "", publisher: s.name, publisherLogo: "", minScore: 80 });
}

export async function getCategory(slug: string): Promise<Category | undefined> {
  return (await getCategories()).find((c) => c.slug === slug);
}

export async function getPostsInCategory(slug: string): Promise<Entry[]> {
  return (await getPosts()).filter((p) => p.categories.includes(slug));
}

export async function allSlugs(): Promise<string[]> {
  const [entries, cats] = await Promise.all([loadEntries(), getCategories()]);
  return [...new Set([...entries.map((e) => e.slug), ...cats.map((c) => c.slug)])].filter(Boolean);
}

/** Admin: every entry including drafts. */
export const getAllEntriesForAdmin = () => loadEntries({ includeDrafts: true });

export function formatDate(isoDate: string | null): string {
  if (!isoDate) return "";
  return new Date(isoDate).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

export function excerptOf(e: Pick<Entry, "excerpt" | "html">, words = 28): string {
  const text = (e.excerpt || e.html.replace(/<style[\s\S]*?<\/style>/gi, "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
  const parts = text.split(" ");
  return parts.length > words ? parts.slice(0, words).join(" ") + "…" : text;
}
