import type { Metadata } from "next";
import Link from "next/link";
import "../blog.css";
import BlogExplorer, { type ExplorerPost } from "@/components/BlogExplorer";
import PostCard from "@/components/PostCard";
import { excerptOf, formatDate, getCategories, getPosts } from "@/lib/content";
import { readingMinutes } from "@/lib/enhance";

export const revalidate = 86400;
export const metadata: Metadata = {
  title: "Blog",
  description:
    "Mobile home skirting guides, repair how-tos, cost breakdowns and financing advice from Mobile Homes & Beyond.",
  alternates: { canonical: "/blog/" },
};

export default async function Blog() {
  const [posts, categories] = await Promise.all([getPosts(), getCategories()]);
  const [lead, ...rest] = posts;
  const side = rest.slice(0, 2);
  // Hero collage: photo-style thumbnails (3:2) read best when tilted, so prefer those.
  const collage = posts.filter((p) => p.featuredImage && !/Artboard|Skirting-0|_Tips/.test(p.featuredImage)).slice(0, 3);

  const topics = categories
    .map((c) => ({ slug: c.slug, name: c.name, count: posts.filter((p) => p.categories.includes(c.slug)).length }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count);

  const explorerPosts: ExplorerPost[] = posts.map((p) => {
    const cat = categories.find((c) => c.slug === p.categories[0]);
    return {
      slug: p.slug,
      title: p.title,
      excerpt: excerptOf(p, 20),
      image: p.featuredImage,
      date: formatDate(p.date),
      isoDate: p.date,
      minutes: readingMinutes(p.html),
      cat: cat ? { slug: cat.slug, name: cat.name } : null,
      cats: p.categories,
    };
  });

  return (
    <>
      <section className="blog-hero">
        <div className="container blog-hero-inner">
          <div>
            <p className="eyebrow">The Mobile Homes &amp; Beyond Journal</p>
            <h1>
              Honest guides for a <em>stronger, better-looking</em> mobile home
            </h1>
            <p className="lead">
              Skirting materials compared, repairs explained step by step, and the real numbers behind
              buying and financing a manufactured home.
            </p>
            <ul className="blog-stats" aria-label="Blog at a glance">
              <li><strong>{posts.length}</strong> in-depth guides</li>
              <li><strong>{topics.length}</strong> topics</li>
              {lead?.date && <li>Last updated <strong>{formatDate(lead.date)}</strong></li>}
            </ul>
          </div>
          {collage.length >= 3 && (
            <div className="hero-collage" aria-hidden="true">
              {collage.map((p) => (
                <Link key={p.slug} href={`/${p.slug}/`} tabIndex={-1}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.featuredImage!} alt="" />
                  <span className="hc-tag">{categories.find((c) => c.slug === p.categories[0])?.name ?? "Guide"}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {lead && (
        <section className="container blog-featured" aria-labelledby="featured-title">
          <h2 id="featured-title" className="kicker">Fresh off the workbench</h2>
          <div className="featured-grid">
            <PostCard post={lead} categories={categories} variant="feature" priority />
            {side.length > 0 && (
              <div className="featured-side">
                {side.map((p) => (
                  <PostCard key={p.slug} post={p} categories={categories} variant="compact" priority />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {topics.length > 0 && (
        <section className="container topic-strip" aria-labelledby="topics-title">
          <h2 id="topics-title" className="kicker">Browse by topic</h2>
          <ul className="topic-tiles">
            {topics.map((t, i) => (
              <li key={t.slug}>
                <Link href={`/${t.slug}/`} className={`topic-tile topic-tile--${i % 5}`}>
                  <span className="topic-name">{t.name}</span>
                  <span className="topic-count">{t.count} {t.count === 1 ? "guide" : "guides"} →</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section-alt blog-all" aria-labelledby="all-title">
        <div className="container">
          <div className="blog-all-head">
            <h2 id="all-title">Every article</h2>
            <p>Filter by topic or search for what you&apos;re fixing.</p>
          </div>
          <BlogExplorer posts={explorerPosts} topics={topics} />
        </div>
      </section>

      <section className="container blog-cta">
        <div className="blog-cta-card">
          <div>
            <p className="eyebrow">Not sure where to start?</p>
            <h2>Compare every skirting material side by side</h2>
            <p>Vinyl, metal, wood, brick, faux stone, concrete, lattice and fiber cement: cost, lifespan and looks in one place.</p>
          </div>
          <Link href="/mobile-home-skirting/" className="btn btn-yellow">See the skirting guide</Link>
        </div>
      </section>
    </>
  );
}
