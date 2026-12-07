import type { NextConfig } from "next";
import { legacyRedirects, legacySitemapSource } from "./lib/legacy-urls";

const nextConfig: NextConfig = {
  trailingSlash: true, // match WordPress permalinks (/slug/)
  // The first entry in redirects() adds the trailing slash, leaving /api/auth/* (Better Auth) alone.
  skipTrailingSlashRedirect: true,
  images: { unoptimized: true },
  // Imports (WordPress XML / JSON) are sent through a server action.
  experimental: { serverActions: { bodySizeLimit: "4mb" } },
  async rewrites() {
    return {
      // Old WordPress sitemap addresses serve the current sitemap directly. These run
      // in Vercel's router (no function), and the sitemap itself is cached.
      beforeFiles: [{ source: legacySitemapSource, destination: "/sitemap.xml" }],
    };
  },
  async headers() {
    return [
      // Keep the *.vercel.app address (and preview deployments) out of search results;
      // only the real domain should be indexed.
      {
        source: "/:path*",
        has: [{ type: "host", value: "(?:.+\\.)?vercel\\.app" }],
        headers: [{ key: "X-Robots-Tag", value: "noindex" }],
      },
    ];
  },
  async redirects() {
    return [
      // Add the trailing slash to page URLs requested without one. This is a config redirect
      // rather than a Proxy because a Proxy runs a function on every request, including pages
      // served from the CDN. Skips files (a dot in the last segment), the Better Auth API
      // (its client calls paths without a slash) and static assets.
      {
        source: "/:path((?!api/|_next/|wp-content/|fonts/)(?:[^/]+/)*[^/.]+(?!/))",
        destination: "/:path/",
        permanent: true,
      },
      ...Object.entries(legacyRedirects).map(([source, destination]) => ({
        source: `${source}/`,
        destination,
        permanent: true,
      })),
      { source: "/category/:slug/", destination: "/:slug/", permanent: true },
      // A trailing slash after a sitemap file (some crawlers add one)
      { source: "/sitemap.xml/", destination: "/sitemap.xml", permanent: true },
      // Old admin URLs and WordPress muscle memory
      { source: "/admin/edit/:id/", destination: "/admin/post/:id/", permanent: false },
      { source: "/admin/new/", destination: "/admin/post/new/", permanent: false },
      { source: "/wp-admin/", destination: "/admin/", permanent: false },
      { source: "/wp-login.php", destination: "/admin/login/", permanent: false },
    ];
  },
};

export default nextConfig;
