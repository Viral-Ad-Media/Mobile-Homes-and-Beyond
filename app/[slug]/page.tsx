import type { Metadata } from "next";
import { SHARE_IMAGE } from "@/lib/brand";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../blog.css";
import EntryBody from "@/components/EntryBody";
import PostCard from "@/components/PostCard";
import ReadingProgress from "@/components/ReadingProgress";
import ShareBar from "@/components/ShareBar";
import TableOfContents from "@/components/TableOfContents";
import { enhanceBody, readingMinutes } from "@/lib/enhance";
import {
  allSlugs,
  excerptOf,
  formatDate,
  getCategories,
  getEntry,
  getPosts,
  getPostsInCategory,
  siteInfo,
} from "@/lib/content";

const AUTHOR = {
  name: "Kenneth McBright",
  role: "Civil engineer & building consultant",
  photo: "/wp-content/uploads/2022/07/young-male-traveler-in-hiking-outfit-standing-near-2021-09-02-08-44-44-utc-300x300.jpg",
  bio: "Kenneth holds a Master's in Civil Engineering and has advised on home builds since 2010. He writes our skirting, repair and home-buying guides.",
};

type Props = { params: Promise<{ slug: string }> };

// Pre-render known URLs; new ones (added in /admin) render on first visit.
export const revalidate = 86400;
export async function generateStaticParams() {
  return (await allSlugs()).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [entry, categories] = await Promise.all([getEntry(slug), getCategories()]);
  const cat = categories.find((c) => c.slug === slug);
  const title = entry?.title || cat?.name || "";
  const description = entry?.seoDescription || (entry ? excerptOf(entry, 30) : cat?.description) || undefined;
  // Rank Math-style settings from the admin (Titles & Meta, and the post's Advanced tab).
  const { getSeoSettings, getSettings } = await import("@/lib/content");
  const [seo, site] = await Promise.all([getSeoSettings(), getSettings()]);
  const image = entry?.featuredImage || seo.defaultImage || undefined;
  return {
    title: { absolute: entry?.seoTitle || `${title} ${seo.separator} ${site.name}` },
    description,
    alternates: { canonical: entry?.canonicalUrl || `/${slug}/` },
    robots: entry?.robotsNoindex ? { index: false, follow: true } : undefined,
    openGraph: {
      title: entry?.seoTitle || title,
      description,
      images: image ? [{ url: image, alt: entry?.featuredImageAlt || title }] : [SHARE_IMAGE],
      type: entry?.type === "post" ? "article" : "website",
      ...(entry?.type === "post" ? { publishedTime: entry.date ?? undefined, modifiedTime: entry.modified ?? undefined } : {}),
    },
    twitter: { card: "summary_large_image", images: [image || SHARE_IMAGE.url] },
  };
}

export default async function SlugPage({ params }: Props) {
  const { slug } = await params;
  const [entry, categories] = await Promise.all([getEntry(slug), getCategories()]);
  const cat = categories.find((c) => c.slug === slug);
  if (!entry && !cat) notFound();

  if (entry?.type === "post") {
    const postCat = categories.find((c) => c.slug === entry.categories[0]);
    const { html, toc: fullToc } = enhanceBody(entry.html, entry.title);
    // Very long outlines get trimmed to the main sections so the sidebar stays scannable.
    const toc = fullToc.length > 18 ? fullToc.filter((t) => t.level === 2) : fullToc;
    const showToc = entry.showToc !== false && toc.length >= 3;
    const minutes = readingMinutes(entry.html);
    const hasAffiliate = /amzn\.to|amazon\.|mhb-product/.test(entry.html);
    const updated =
      entry.modified && entry.date && new Date(entry.modified).getTime() - new Date(entry.date).getTime() > 7 * 864e5
        ? entry.modified
        : null;
    const allPosts = await getPosts();
    const others = allPosts.filter((p) => p.slug !== entry.slug);
    const related = [
      ...others.filter((p) => p.categories.some((c) => entry.categories.includes(c))),
      ...others.filter((p) => !p.categories.some((c) => entry.categories.includes(c))),
    ].slice(0, 3);
    const url = `${siteInfo.url.replace(/\/$/, "")}/${entry.slug}/`;

    return (
      <>
        <ReadingProgress target="article-body" />
        <article className="post">
          <header className="post-hero">
            <div className="container post-hero-inner">
              <nav className="crumbs" aria-label="Breadcrumb">
                <Link href="/">Home</Link>
                <span aria-hidden="true">/</span>
                <Link href="/blog/">Blog</Link>
                {postCat && (
                  <>
                    <span aria-hidden="true">/</span>
                    <Link href={`/${postCat.slug}/`}>{postCat.name}</Link>
                  </>
                )}
              </nav>
              {postCat && <Link href={`/${postCat.slug}/`} className="pill">{postCat.name}</Link>}
              <h1>{entry.title}</h1>
              <p className="post-dek">{entry.seoDescription || excerptOf(entry, 32)}</p>
              <div className="post-meta">
                <Link href="/about-author/" className="byline">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={AUTHOR.photo} alt="" width="44" height="44" />
                  <span>
                    <strong>{AUTHOR.name}</strong>
                    <span>{AUTHOR.role}</span>
                  </span>
                </Link>
                <ul className="post-facts">
                  <li><time dateTime={entry.date ?? undefined}>{formatDate(entry.date)}</time></li>
                  {updated && <li>Updated <time dateTime={updated}>{formatDate(updated)}</time></li>}
                  <li>{minutes} min read</li>
                </ul>
              </div>
            </div>
          </header>

          {entry.featuredImage && (
            <div className="container post-cover">
              <div
                className="post-cover-frame"
                style={{ "--img": `url("${entry.featuredImage}")` } as React.CSSProperties}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={entry.featuredImage} alt={entry.featuredImageAlt || entry.title} fetchPriority="high" />
              </div>
            </div>
          )}

          <div className={`container post-layout${showToc ? " has-toc" : ""}`}>
            {showToc && (
              <aside className="post-aside">
                <TableOfContents items={toc} variant="sidebar" />
              </aside>
            )}
            <div className="post-main" id="article-body">
              {hasAffiliate && (
                <p className="affiliate-note">
                  <strong>Heads up:</strong> some links in this guide are affiliate links. If you buy through them we may
                  earn a small commission at no extra cost to you. It never changes what we recommend.
                </p>
              )}
              {showToc && <TableOfContents items={toc} variant="inline" />}
              <EntryBody html={html} />

              <footer className="post-footer">
                {entry.categories.length > 0 && (
                  <div className="post-tags">
                    <span>Filed under</span>
                    {entry.categories.map((slug) => {
                      const c = categories.find((x) => x.slug === slug);
                      return c ? <Link key={slug} href={`/${slug}/`} className="pill pill--soft">{c.name}</Link> : null;
                    })}
                  </div>
                )}
                <ShareBar url={url} title={entry.title} />
                <div className="author-box">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={AUTHOR.photo} alt={AUTHOR.name} width="88" height="88" loading="lazy" />
                  <div>
                    <p className="author-kicker">Written by</p>
                    <p className="author-name">{AUTHOR.name}</p>
                    <p>{AUTHOR.bio}</p>
                    <Link href="/about-author/">More about {AUTHOR.name.split(" ")[0]} →</Link>
                  </div>
                </div>
              </footer>
            </div>
          </div>
        </article>

        {related.length > 0 && (
          <section className="section-alt related" aria-labelledby="related-title">
            <div className="container">
              <div className="related-head">
                <h2 id="related-title">Keep reading</h2>
                <Link href="/blog/">All articles →</Link>
              </div>
              <div className="card-grid card-grid--3">
                {related.map((p) => <PostCard key={p.slug} post={p} categories={categories} />)}
              </div>
            </div>
          </section>
        )}
      </>
    );
  }

  const catPosts = cat ? await getPostsInCategory(slug) : [];

  // Pure category archive: same look as the blog.
  if (!entry && cat) {
    return (
      <>
        <section className="blog-hero blog-hero--small">
          <div className="container blog-hero-inner">
            <nav className="crumbs crumbs--light" aria-label="Breadcrumb">
              <Link href="/">Home</Link>
              <span aria-hidden="true">/</span>
              <Link href="/blog/">Blog</Link>
            </nav>
            <p className="eyebrow">Topic</p>
            <h1>{cat.name}</h1>
            {cat.description && <p className="lead">{cat.description}</p>}
            <ul className="blog-stats">
              <li><strong>{catPosts.length}</strong> {catPosts.length === 1 ? "guide" : "guides"}</li>
            </ul>
          </div>
        </section>
        <section className="container section">
          {catPosts.length ? (
            <div className="card-grid">
              {catPosts.map((p, i) => <PostCard key={p.slug} post={p} categories={categories} priority={i < 3} />)}
            </div>
          ) : (
            <p>No articles in this topic yet. <Link href="/blog/">Browse the blog</Link>.</p>
          )}
        </section>
      </>
    );
  }

  return (
    <>
      <section className="page-hero">
        <div className="container">
          <h1>{entry?.title ?? cat!.name}</h1>
          {!entry && cat?.description && <p className="lead">{cat.description}</p>}
        </div>
      </section>
      {entry && (
        <div className="container section">
          <EntryBody entry={entry} />
        </div>
      )}
      {catPosts.length > 0 && (
        <section className="container section">
          {entry && <h2 className="section-title">Articles</h2>}
          <div className="card-grid">
            {catPosts.map((p) => <PostCard key={p.slug} post={p} categories={categories} />)}
          </div>
        </section>
      )}
    </>
  );
}
