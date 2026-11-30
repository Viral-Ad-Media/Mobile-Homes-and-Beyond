import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { can, canEditEntry } from "@/lib/admin/caps";
import { listCategories, listEntries, listTags, statusCounts } from "@/lib/admin/queries";
import EntriesTable from "./EntriesTable";

export type ListParams = { post_status?: string; s?: string; category?: string; tag?: string; orderby?: string; order?: string; author?: string };

export default async function EntriesScreen({ type, params }: { type: "post" | "page"; params: ListParams }) {
  const user = await requireUser(type === "page" ? "edit_pages" : "edit_posts");
  const base = type === "post" ? "/admin/posts/" : "/admin/pages/";
  const status = params.post_status ?? "all";
  const mine = params.author === "me";
  const [rows, counts, mineCounts, categories, tags] = await Promise.all([
    listEntries({
      type, status, search: params.s, category: params.category, tag: params.tag, orderBy: params.orderby,
      order: params.order === "asc" ? "asc" : "desc", authorId: mine ? user.id : undefined,
    }),
    statusCounts(type),
    statusCounts(type, user.id),
    listCategories(),
    listTags(),
  ]);
  const qs = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { ...params, ...extra };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return base + (s ? `?${s}` : "");
  };
  const sortLink = Object.fromEntries(
    ["title", "seo", "date"].map((k) => {
      const active = (params.orderby ?? "date") === k;
      const dir = active ? (params.order === "asc" ? "asc" : "desc") : "desc";
      return [k, { href: qs({ orderby: k, order: active && dir === "desc" ? "asc" : "desc" }), active, dir }];
    }),
  );
  const links: [string, string, number][] = [
    ["all", "All", counts.all ?? 0],
    ["mine", "Mine", mineCounts.all ?? 0],
    ["published", "Published", counts.published ?? 0],
    ["future", "Scheduled", counts.future ?? 0],
    ["draft", "Drafts", counts.draft ?? 0],
    ["pending", "Pending", counts.pending ?? 0],
    ["private", "Private", counts.private ?? 0],
    ["trash", "Trash", counts.trash ?? 0],
  ];
  const label = type === "post" ? "Posts" : "Pages";
  const back = qs({});
  return (
    <div className="wrap">
      <h1 className="wp-heading">{label}</h1>
      {(type === "post" || can(user.role, "edit_pages")) && (
        <Link href={`/admin/post/new/?type=${type}`} className="page-title-action">Add New {type === "post" ? "Post" : "Page"}</Link>
      )}
      {params.s && <span className="description"> Search results for: <strong>{params.s}</strong></span>}
      <hr className="wp-header-end" />
      <ul className="subsubsub">
        {links
          .filter(([k, , n]) => k === "all" || n > 0)
          .map(([k, l, n]) => {
            const href = k === "mine" ? `${base}?author=me` : k === "all" ? base : `${base}?post_status=${k}`;
            const current = k === "mine" ? mine : !mine && status === k;
            return <li key={k}><Link href={href} className={current ? "current" : undefined}>{l} <span className="count">({n})</span></Link></li>;
          })}
      </ul>
      <form className="search-box" action={base}>
        {params.post_status && <input type="hidden" name="post_status" value={params.post_status} />}
        <input type="search" name="s" defaultValue={params.s} aria-label={`Search ${label}`} />
        <button className="button">Search {label}</button>
      </form>
      {(params.category || params.tag) && (
        <p style={{ clear: "both", paddingTop: 8 }}>
          Filtered by {params.category ? `category “${categories.find((c) => c.slug === params.category)?.name ?? params.category}”` : `tag “${tags.find((t) => t.slug === params.tag)?.name ?? params.tag}”`}. <Link href={base}>Clear filter</Link>
        </p>
      )}
      <EntriesTable
        type={type}
        rows={rows.map((r) => ({
          ...r, publishedAt: r.publishedAt?.toISOString() ?? null, updatedAt: r.updatedAt.toISOString(),
          canEdit: canEditEntry(user.role, user.id, r),
        }))}
        categories={categories}
        tags={tags}
        back={back}
        trash={status === "trash"}
        canPublish={can(user.role, type === "page" ? "edit_pages" : "publish_posts")}
        sortLink={sortLink}
      />
    </div>
  );
}
