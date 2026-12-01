"use client";
import Link from "next/link";
import { useMemo, useState } from "react";

export type ExplorerPost = {
  slug: string;
  title: string;
  excerpt: string;
  image: string | null;
  date: string;
  isoDate: string | null;
  minutes: number;
  cat: { slug: string; name: string } | null;
  cats: string[];
};

type Topic = { slug: string; name: string; count: number };

/** Topic chips + search over the article grid. Works without JS too (all posts are rendered). */
export default function BlogExplorer({ posts, topics }: { posts: ExplorerPost[]; topics: Topic[] }) {
  const [topic, setTopic] = useState<string>("all");
  const [q, setQ] = useState("");

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return posts.filter(
      (p) =>
        (topic === "all" || p.cats.includes(topic)) &&
        (!needle || p.title.toLowerCase().includes(needle) || p.excerpt.toLowerCase().includes(needle)),
    );
  }, [posts, topic, q]);

  return (
    <div className="explorer">
      <div className="explorer-bar">
        <div className="chips" role="tablist" aria-label="Filter by topic">
          <button
            role="tab"
            aria-selected={topic === "all"}
            className={`chip${topic === "all" ? " is-active" : ""}`}
            onClick={() => setTopic("all")}
          >
            All <span className="chip-count">{posts.length}</span>
          </button>
          {topics.map((t) => (
            <button
              key={t.slug}
              role="tab"
              aria-selected={topic === t.slug}
              className={`chip${topic === t.slug ? " is-active" : ""}`}
              onClick={() => setTopic(t.slug)}
            >
              {t.name} <span className="chip-count">{t.count}</span>
            </button>
          ))}
        </div>
        <label className="search">
          <span className="sr-only">Search articles</span>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M10.5 3a7.5 7.5 0 0 1 5.9 12.1l4.8 4.8-1.4 1.4-4.8-4.8A7.5 7.5 0 1 1 10.5 3Zm0 2a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z"
              fill="currentColor"
            />
          </svg>
          <input type="search" placeholder="Search guides…" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      <p className="explorer-count" aria-live="polite">
        {shown.length === posts.length ? `${posts.length} articles` : `${shown.length} of ${posts.length} articles`}
      </p>

      {shown.length ? (
        <div className="card-grid">
          {shown.map((p) => (
            <article key={p.slug} className="card card--default">
              <Link
                href={`/${p.slug}/`}
                className="card-media"
                tabIndex={-1}
                aria-hidden="true"
                style={p.image ? ({ "--img": `url("${p.image}")` } as React.CSSProperties) : undefined}
              >
                {p.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.image} alt="" loading="lazy" />
                ) : (
                  <span className="card-media-fallback">MHB</span>
                )}
              </Link>
              <div className="card-body">
                {p.cat && (
                  <Link href={`/${p.cat.slug}/`} className="card-cat">
                    {p.cat.name}
                  </Link>
                )}
                <h3>
                  <Link href={`/${p.slug}/`}>{p.title}</Link>
                </h3>
                <p>{p.excerpt}</p>
                <div className="card-meta">
                  <time dateTime={p.isoDate ?? undefined}>{p.date}</time>
                  <span aria-hidden="true">·</span>
                  <span>{p.minutes} min read</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="explorer-empty">
          <p>No articles match that yet.</p>
          <button className="btn" onClick={() => { setQ(""); setTopic("all"); }}>
            Show all articles
          </button>
        </div>
      )}
    </div>
  );
}
