import Link from "next/link";
import { asc, ne } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/admin/caps";
import { rescoreAll } from "@/lib/admin/actions/entries";
import { getSeoSettings } from "@/lib/content";
import { db, schema } from "@/lib/db";
import { bandOf, parseKeywords } from "@/lib/seo/analyze";

export const metadata = { title: "SEO Analyzer" };

export default async function SeoAnalyzer() {
  const user = await requireUser("edit_posts");
  const e = schema.entries;
  const [rows, seo] = await Promise.all([
    db().select({ id: e.id, type: e.type, title: e.title, slug: e.slug, status: e.status, kw: e.focusKeyword, score: e.seoScore, desc: e.seoDescription, img: e.featuredImage, noindex: e.robotsNoindex })
      .from(e).where(ne(e.status, "trash")).orderBy(asc(e.seoScore), asc(e.title)),
    getSeoSettings(),
  ]);
  const scored = rows.filter((r) => r.kw && r.score != null);
  const avg = scored.length ? Math.round(scored.reduce((s, r) => s + (r.score ?? 0), 0) / scored.length) : 0;
  const count = { good: 0, ok: 0, poor: 0 };
  for (const r of scored) count[bandOf(r.score!) as keyof typeof count]++;
  const below = scored.filter((r) => (r.score ?? 0) < seo.minScore).length;
  // Two posts targeting the same keyword compete with each other in Google.
  const kwMap = new Map<string, string[]>();
  for (const r of rows) { const k = parseKeywords(r.kw)[0]?.toLowerCase(); if (k) kwMap.set(k, [...(kwMap.get(k) ?? []), r.title]); }
  const dupes = [...kwMap].filter(([, t]) => t.length > 1);
  const pct = (n: number) => (scored.length ? (n / scored.length) * 100 : 0);

  return (
    <div className="wrap">
      <h1 className="wp-heading">SEO Analyzer</h1>
      {can(user.role, "manage_options") && (
        <form action={rescoreAll} style={{ display: "inline" }}><button className="page-title-action">Recalculate all scores</button></form>
      )}
      <hr className="wp-header-end" />
      <div className="dash-grid">
        <div className="postbox">
          <div className="postbox-header"><h2>Overall</h2></div>
          <div className="inside">
            <p style={{ fontSize: 40, margin: "4px 0", fontWeight: 600 }}><span className={`rm-badge ${bandOf(avg)}`} style={{ fontSize: 28, height: 48, padding: "0 14px" }}>{avg}/100</span></p>
            <p>Average SEO score across {scored.length} posts and pages with a focus keyword.</p>
            <div className="seo-dist" aria-hidden="true">
              <span style={{ width: `${pct(count.good)}%`, background: "#10ac84" }} />
              <span style={{ width: `${pct(count.ok)}%`, background: "#ff9f43" }} />
              <span style={{ width: `${pct(count.poor)}%`, background: "#ee5253" }} />
            </div>
            <p><span className="rm-badge good">{count.good}</span> good (81+) · <span className="rm-badge ok">{count.ok}</span> needs work · <span className="rm-badge poor">{count.poor}</span> poor</p>
          </div>
        </div>
        <div className="postbox">
          <div className="postbox-header"><h2>To do</h2></div>
          <div className="inside">
            <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.8 }}>
              <li>{below === 0 ? "✅" : "⚠️"} {below} item{below === 1 ? "" : "s"} below your target score of {seo.minScore}</li>
              <li>{rows.filter((r) => !r.kw).length === 0 ? "✅" : "⚠️"} {rows.filter((r) => !r.kw).length} without a focus keyword</li>
              <li>{rows.filter((r) => !r.desc).length === 0 ? "✅" : "⚠️"} {rows.filter((r) => !r.desc).length} without a meta description</li>
              <li>{rows.filter((r) => r.type === "post" && !r.img).length === 0 ? "✅" : "⚠️"} {rows.filter((r) => r.type === "post" && !r.img).length} posts without a featured image</li>
              <li>{dupes.length === 0 ? "✅" : "⚠️"} {dupes.length} focus keyword{dupes.length === 1 ? "" : "s"} used more than once</li>
            </ul>
            {dupes.length > 0 && <p className="description">Shared keywords: {dupes.map(([k, t]) => `“${k}” (${t.length})`).join(", ")}</p>}
          </div>
        </div>
      </div>
      <h2 style={{ marginTop: 20 }}>All posts and pages</h2>
      <table className="wp-list-table widefat striped">
        <thead><tr><th>Title</th><th>Type</th><th>Focus keyword</th><th style={{ width: 110 }}>SEO score</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><strong><Link href={`/admin/post/${r.id}/`}>{r.title}</Link></strong>{r.status !== "published" && <span className="description"> — {r.status}</span>}{r.noindex && <span className="description"> — noindex</span>}</td>
              <td style={{ textTransform: "capitalize" }}>{r.type}</td>
              <td>{r.kw || <span style={{ color: "#d63638" }}>Not set</span>}</td>
              <td>{r.kw && r.score != null ? <span className={`rm-badge ${bandOf(r.score)}`}>{r.score} / 100</span> : <span className="rm-badge none">N/A</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
