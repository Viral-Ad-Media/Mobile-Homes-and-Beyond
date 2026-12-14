import { eq } from "drizzle-orm";
import { getCategories, getEntry, getSeoSettings, getSettings, siteInfo } from "@/lib/content";
import { db, hasDatabase, schema } from "@/lib/db";
import { LOGO_IMAGE, SHARE_IMAGE } from "@/lib/brand";

const abs = (u: string) => (/^https?:\/\//.test(u) ? u : `${siteInfo.url.replace(/\/$/, "")}${u.startsWith("/") ? "" : "/"}${u}`);

/** BlogPosting + BreadcrumbList JSON-LD for a post (what Rank Math outputs by default). */
export default async function ArticleSchema({ slug }: { slug: string }) {
  const entry = await getEntry(slug);
  if (!entry || entry.type !== "post") return null;
  const [cats, seo, site] = await Promise.all([getCategories(), getSeoSettings(), getSettings()]);
  let author = seo.publisher || site.name;
  if (entry.authorId && hasDatabase()) {
    const [u] = await db().select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, entry.authorId));
    if (u?.name) author = u.name;
  }
  const url = abs(`/${entry.slug}/`);
  const cat = cats.find((c) => c.slug === entry.categories[0]);
  const image = entry.featuredImage || seo.defaultImage || SHARE_IMAGE.url;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: entry.seoTitle || entry.title,
        description: entry.seoDescription || undefined,
        url,
        mainEntityOfPage: url,
        datePublished: entry.date ?? undefined,
        dateModified: entry.modified ?? entry.date ?? undefined,
        image: image ? abs(image) : undefined,
        keywords: entry.focusKeyword || undefined,
        articleSection: cat?.name,
        author: { "@type": "Person", name: author },
        publisher: {
          "@type": "Organization",
          name: seo.publisher || site.name,
          url: abs("/"),
          logo: { "@type": "ImageObject", url: abs(seo.publisherLogo || LOGO_IMAGE) },
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: abs("/") },
          ...(cat ? [{ "@type": "ListItem", position: 2, name: cat.name, item: abs(`/${cat.slug}/`) }] : []),
          { "@type": "ListItem", position: cat ? 3 : 2, name: entry.title, item: url },
        ],
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
