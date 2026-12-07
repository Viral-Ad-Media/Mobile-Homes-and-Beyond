import type { MetadataRoute } from "next";
import { getCategories, getPages, getPosts, siteInfo, type Entry } from "@/lib/content";
import { legacyRedirects } from "@/lib/legacy-urls";
import { listRedirectSources } from "@/lib/redirects";

export const revalidate = 3600;

/**
 * Lists only final, canonical URLs on the production domain: nothing that
 * redirects (Redirections in the admin, or the legacy list in next.config),
 * nothing marked noindex, and no entry whose canonical points elsewhere.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pages, posts, categories, dbRedirects] = await Promise.all([
    getPages(),
    getPosts(),
    getCategories(),
    listRedirectSources(),
  ]);
  const base = siteInfo.url;
  const path = (slug: string) => `/${slug ? slug + "/" : ""}`;
  const redirected = new Set([...dbRedirects, ...Object.keys(legacyRedirects).map((s) => `${s.toLowerCase()}/`)]);

  const isCanonical = (e: Entry) => {
    if (e.robotsNoindex) return false;
    if (!e.canonicalUrl) return true;
    try {
      const c = new URL(e.canonicalUrl, base);
      const self = new URL(path(e.slug), base);
      return c.host.replace(/^www\./, "") === self.host.replace(/^www\./, "") && c.pathname.replace(/\/?$/, "/") === self.pathname;
    } catch {
      return true;
    }
  };

  const seen = new Set<string>();
  const out: MetadataRoute.Sitemap = [];
  const add = (slug: string, lastModified?: string | null) => {
    const p = path(slug);
    const key = decodeURIComponent(p).toLowerCase();
    if (seen.has(key) || redirected.has(key)) return;
    seen.add(key);
    out.push({ url: `${base}${p}`, ...(lastModified ? { lastModified } : {}) });
  };

  add("");
  add("blog");
  for (const p of pages.filter(isCanonical)) add(p.slug, p.modified);
  for (const p of posts.filter(isCanonical)) add(p.slug, p.modified);
  for (const c of categories) add(c.slug);
  return out;
}
