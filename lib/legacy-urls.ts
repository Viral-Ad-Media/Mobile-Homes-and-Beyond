/**
 * Old URLs that next.config.ts redirects. Shared with app/sitemap.ts so the
 * sitemap never lists a URL that redirects. No "server-only" here: next.config
 * imports this file.
 *
 * The hacked WordPress install had fake folders at these URLs that served an
 * attacker's pages. Search engines may have indexed them, so send them
 * permanently to the real articles.
 */
export const legacyRedirects: Record<string, string> = {
  "/general": "/",
  "/metal-mobile-home-skirting": "/metal-mobilehome-skirting/",
  "/mobile-home-wood-skirting": "/mobilehome-wood-skirting/",
  "/mobile-homes-brick-skirting": "/mobilehomes-brick-skirting/",
  "/mobile-homes-concrete-skirting": "/mobilehomes-concrete-skirting/",
  "/mobile-homes-faux-stone-skirting": "/best-mobile-homes-faux-stone-skirting/",
  "/mobile-homes-fiber-cement-skirting": "/mobile-homes-fiber-cement-skirting-installation/",
  "/mobile-homes-lattice-skirting": "/best-mobile-homes-lattice-skirting/",
  "/mobile-homes-vinyl-skirting": "/mobilehomes-vinyl-skirting/",
  // Older slugs of current posts
  "/lattice-skirting-types-and-the-best-for-mobile-homes": "/best-mobile-homes-lattice-skirting/",
  "/manufactured-home-financing-options-comparing-loans": "/manufactured-home-financing-options/",
  "/mobile-home-skirting-repair-how-to-spot-damage-early": "/mobile-home-skirting-repair/",
  "/home": "/",
};

/**
 * Sitemap addresses WordPress (core and Rank Math / Yoast) published, which
 * Google may still have on file: /sitemap_index.xml, /post-sitemap.xml,
 * /page-sitemap.xml, /category-sitemap.xml, /post-sitemap2.xml,
 * /wp-sitemap.xml, /wp-sitemap-posts-post-1.xml and so on. next.config.ts
 * serves the current sitemap at each of them (a rewrite, so a 200 and valid
 * XML, not a redirect).
 */
export const legacySitemapSource =
  "/:file((?:sitemap_index|sitemap-index|sitemap\\d+|[a-z_]+-sitemap\\d*|wp-sitemap(?:-[a-z0-9_-]+)?)\\.xml)";
