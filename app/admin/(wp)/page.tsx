import Link from "next/link";
import { desc, ne, sql } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { can } from "@/lib/admin/caps";
import { quickDraft } from "@/lib/admin/actions/entries";
import { wpDate } from "@/lib/admin/util";
import { getSettings } from "@/lib/content";
import { db, schema } from "@/lib/db";
import { bandOf } from "@/lib/seo/analyze";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await requireUser("read");
  const e = schema.entries;
  const [counts, recent, drafts, scores, settings, [{ media }], [{ cats }]] = await Promise.all([
    db().select({ type: e.type, status: e.status, n: sql<number>`count(*)::int` }).from(e).groupBy(e.type, e.status),
    db().select({ id: e.id, title: e.title, slug: e.slug, publishedAt: e.publishedAt, status: e.status }).from(e).where(sql`${e.status} in ('published','future')`).orderBy(desc(e.publishedAt)).limit(6),
    db().select({ id: e.id, title: e.title, updatedAt: e.updatedAt }).from(e).where(sql`${e.status} = 'draft'`).orderBy(desc(e.updatedAt)).limit(4),
    db().select({ id: e.id, title: e.title, score: e.seoScore, kw: e.focusKeyword }).from(e).where(ne(e.status, "trash")),
    getSettings(),
    db().select({ media: sql<number>`count(*)::int` }).from(schema.media),
    db().select({ cats: sql<number>`count(*)::int` }).from(schema.categories),
  ]);
  const n = (type: string, status?: string) => counts.filter((c) => c.type === type && (status ? c.status === status : c.status !== "trash")).reduce((s, c) => s + c.n, 0);
  const scored = scores.filter((s) => s.kw && s.score != null);
  const avg = scored.length ? Math.round(scored.reduce((s, x) => s + (x.score ?? 0), 0) / scored.length) : 0;
  const bands = { good: 0, ok: 0, poor: 0 };
  for (const s of scored) bands[bandOf(s.score!) as "good" | "ok" | "poor"]++;
  const noKw = scores.filter((s) => !s.kw).length;
  const lowest = [...scored].sort((a, b) => (a.score ?? 0) - (b.score ?? 0)).slice(0, 5);

  return (
    <div className="wrap">
      <h1>Dashboard</h1>
      <div className="welcome-panel">
        <h2>Welcome back, {user.name}!</h2>
        <p className="description">Here&apos;s what&apos;s happening on {settings.name}.</p>
        <div className="welcome-cols">
          <div>
            <h3>Get Started</h3>
            {can(user.role, "edit_posts") && <Link className="button button-primary button-large" href="/admin/post/new/?type=post">Write a new post</Link>}
            <p><Link href="/" target="_blank">View your site</Link></p>
          </div>
          <div>
            <h3>Next Steps</h3>
            <ul>
              {can(user.role, "edit_pages") && <li><Link href="/admin/post/new/?type=page">Add a page</Link></li>}
              {can(user.role, "manage_products") && <li><Link href="/admin/products/new/">Add an affiliate product</Link></li>}
              <li><Link href="/admin/seo/">Check your SEO scores</Link></li>
            </ul>
          </div>
          <div>
            <h3>More Actions</h3>
            <ul>
              {can(user.role, "edit_theme_options") && <li><Link href="/admin/menus/">Manage menus</Link> or <Link href="/admin/widgets/">widgets</Link></li>}
              {can(user.role, "manage_options") && <li><Link href="/admin/redirects/">Manage redirects</Link></li>}
              {can(user.role, "export") && <li><Link href="/admin/export/">Back up your content</Link></li>}
            </ul>
          </div>
        </div>
      </div>

      <div className="dash-grid">
        <div className="postbox">
          <div className="postbox-header"><h2>At a Glance</h2></div>
          <div className="inside">
            <ul className="glance">
              <li><Link href="/admin/posts/">📌 {n("post", "published")} Posts</Link></li>
              <li><Link href="/admin/pages/">📄 {n("page", "published")} Pages</Link></li>
              <li><Link href="/admin/posts/?post_status=draft">✏️ {n("post", "draft") + n("page", "draft")} Drafts</Link></li>
              <li><Link href="/admin/posts/?post_status=pending">⏳ {n("post", "pending")} Pending review</Link></li>
              <li><Link href="/admin/media/">🖼️ {media} Media files</Link></li>
              <li><Link href="/admin/categories/">🗂️ {cats} Categories</Link></li>
            </ul>
          </div>
        </div>

        <div className="postbox">
          <div className="postbox-header"><h2>Rank Math SEO Overview</h2></div>
          <div className="inside">
            <p style={{ margin: 0 }}>Average SEO score: <span className={`rm-badge ${bandOf(avg)}`}>{avg} / 100</span> across {scored.length} items with a focus keyword.</p>
            <div className="seo-dist" aria-hidden="true">
              <span style={{ width: `${(bands.good / Math.max(1, scored.length)) * 100}%`, background: "#10ac84" }} />
              <span style={{ width: `${(bands.ok / Math.max(1, scored.length)) * 100}%`, background: "#ff9f43" }} />
              <span style={{ width: `${(bands.poor / Math.max(1, scored.length)) * 100}%`, background: "#ee5253" }} />
            </div>
            <p className="description" style={{ margin: 0 }}>Good (81+): {bands.good} · Needs work (51–80): {bands.ok} · Poor (≤50): {bands.poor} · No keyword: {noKw}</p>
            <h3 style={{ fontSize: 13, margin: "12px 0 6px" }}>Lowest scores</h3>
            <ul className="activity-list">
              {lowest.map((s) => (
                <li key={s.id} style={{ gridTemplateColumns: "60px 1fr" }}>
                  <span className={`rm-badge ${bandOf(s.score!)}`}>{s.score}</span>
                  <Link href={`/admin/post/${s.id}/`}>{s.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="postbox">
          <div className="postbox-header"><h2>Activity</h2></div>
          <div className="inside">
            <h3 style={{ fontSize: 13, color: "#646970", fontWeight: 400, marginBottom: 6 }}>Recently Published</h3>
            <ul className="activity-list">
              {recent.map((r) => (
                <li key={r.id}>
                  <span>{r.status === "future" ? "Scheduled " : ""}{wpDate(r.publishedAt)}</span>
                  <Link href={`/admin/post/${r.id}/`}>{r.title}</Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {can(user.role, "edit_posts") && (
          <div className="postbox">
            <div className="postbox-header"><h2>Quick Draft</h2></div>
            <div className="inside">
              <form action={quickDraft} style={{ display: "grid", gap: 10 }}>
                <label style={{ display: "grid", gap: 3 }}>Title<input type="text" name="title" /></label>
                <label style={{ display: "grid", gap: 3 }}>Content<textarea name="content" rows={4} placeholder="What's on your mind?" /></label>
                <div><button className="button button-primary">Save Draft</button></div>
              </form>
              {drafts.length > 0 && (
                <>
                  <h3 style={{ fontSize: 13, margin: "14px 0 6px" }}>Your Recent Drafts</h3>
                  <ul className="activity-list">
                    {drafts.map((d) => (
                      <li key={d.id} style={{ gridTemplateColumns: "1fr auto" }}>
                        <Link href={`/admin/post/${d.id}/`}>{d.title}</Link>
                        <span>{new Date(d.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
