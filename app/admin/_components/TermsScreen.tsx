import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { bulkTerms, saveTerm } from "@/lib/admin/actions/terms";
import { listCategories, listTags } from "@/lib/admin/queries";

type Term = { slug: string; name: string; description: string; count: number; parent?: string | null };

/** Categories / Tags screen: add form on the left, list table on the right (like edit-tags.php). */
export default async function TermsScreen({ tax, search }: { tax: "category" | "tag"; search?: string }) {
  await requireUser("manage_categories");
  const all: Term[] = tax === "category" ? await listCategories() : await listTags();
  const label = tax === "category" ? "Categories" : "Tags";
  const one = tax === "category" ? "Category" : "Tag";
  const base = tax === "category" ? "/admin/categories/" : "/admin/tags/";
  const q = search?.toLowerCase().trim();
  const rows = q ? all.filter((t) => t.name.toLowerCase().includes(q) || t.slug.includes(q)) : all;
  // Children listed under their parent with a dash, as WordPress does.
  const ordered: (Term & { depth: number })[] = [];
  if (tax === "category" && !q) {
    const walk = (parent: string | null, depth: number) => {
      for (const t of rows.filter((r) => (r.parent ?? null) === parent)) { ordered.push({ ...t, depth }); if (depth < 4) walk(t.slug, depth + 1); }
    };
    walk(null, 0);
    for (const t of rows) if (!ordered.find((o) => o.slug === t.slug)) ordered.push({ ...t, depth: 0 });
  } else ordered.push(...rows.map((r) => ({ ...r, depth: 0 })));

  return (
    <div className="wrap">
      <h1 className="wp-heading">{label}</h1>
      {search && <span className="description"> Search results for: <strong>{search}</strong></span>}
      <hr className="wp-header-end" />
      <form className="search-box" action={base}>
        <input type="search" name="s" defaultValue={search} aria-label={`Search ${label}`} />
        <button className="button">Search {label}</button>
      </form>
      <div className="col-wrap">
        <div>
          <h2>Add New {one}</h2>
          <form action={saveTerm}>
            <input type="hidden" name="taxonomy" value={tax} />
            <div className="form-field"><label htmlFor="tag-name">Name</label><input type="text" id="tag-name" name="name" required /><p>The name is how it appears on your site.</p></div>
            <div className="form-field"><label htmlFor="tag-slug">Slug</label><input type="text" id="tag-slug" name="slug" /><p>The “slug” is the URL-friendly version of the name. Lowercase letters, numbers and hyphens only.</p></div>
            {tax === "category" && (
              <div className="form-field">
                <label htmlFor="parent">Parent Category</label>
                <select id="parent" name="parent" defaultValue=""><option value="">None</option>{all.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
              </div>
            )}
            <div className="form-field"><label htmlFor="tag-description">Description</label><textarea id="tag-description" name="description" rows={5} /><p>Shown on the {tax} archive page and used as its meta description.</p></div>
            <p className="submit"><button className="button button-primary">Add New {one}</button></p>
          </form>
        </div>
        <div>
          <form action={bulkTerms}>
            <input type="hidden" name="taxonomy" value={tax} />
            <div className="tablenav">
              <div className="actions">
                <select name="bulk" aria-label="Bulk actions" defaultValue="">
                  <option value="">Bulk actions</option>
                  <option value="delete">Delete</option>
                  <option value="merge">Merge into…</option>
                </select>
                <select name="mergeInto" aria-label={`Merge into ${one.toLowerCase()}`} defaultValue="">
                  <option value="">(merge target)</option>
                  {all.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
                </select>
                <button className="button">Apply</button>
              </div>
              <div className="tablenav-pages">{rows.length} item{rows.length === 1 ? "" : "s"}</div>
            </div>
            <table className="wp-list-table widefat striped">
              <thead><tr><td className="check-column"><span className="screen-reader-text" style={{ position: "absolute", left: -9999 }}>Select</span></td><th>Name</th><th>Description</th><th>Slug</th><th style={{ width: 70 }}>Count</th></tr></thead>
              <tbody>
                {ordered.length === 0 && <tr className="no-items"><td colSpan={5}>No {label.toLowerCase()} found.</td></tr>}
                {ordered.map((t) => (
                  <tr key={t.slug}>
                    <th className="check-column"><input type="checkbox" name="ids" value={t.slug} aria-label={`Select ${t.name}`} /></th>
                    <td>
                      <strong><Link href={`${base}${t.slug}/`}>{"— ".repeat(t.depth)}{t.name}</Link></strong>
                      <div className="row-actions">
                        <Link href={`${base}${t.slug}/`}>Edit</Link> |{" "}
                        {tax === "category" && <><a href={`/${t.slug}/`} target="_blank" rel="noreferrer">View</a> | </>}
                        <Link href={`/admin/posts/?${tax}=${t.slug}`}>Posts</Link>
                      </div>
                    </td>
                    <td>{t.description || <span aria-hidden="true">—</span>}</td>
                    <td>{t.slug}</td>
                    <td><Link href={`/admin/posts/?${tax}=${t.slug}`}>{t.count}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="description" style={{ marginTop: 10 }}>
              Deleting a {tax} doesn&apos;t delete its posts. Merging moves every post to the target{tax === "category" ? " and redirects the old category URL to it" : ""}.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
