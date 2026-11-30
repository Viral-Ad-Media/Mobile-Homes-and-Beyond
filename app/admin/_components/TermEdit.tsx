import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { bulkTerms, saveTerm } from "@/lib/admin/actions/terms";
import { listCategories, listTags } from "@/lib/admin/queries";

export default async function TermEdit({ tax, slug }: { tax: "category" | "tag"; slug: string }) {
  await requireUser("manage_categories");
  const all = tax === "category" ? await listCategories() : await listTags();
  const t = all.find((x) => x.slug === slug) as (typeof all)[number] & { parent?: string | null };
  if (!t) notFound();
  const one = tax === "category" ? "Category" : "Tag";
  const base = tax === "category" ? "/admin/categories/" : "/admin/tags/";
  return (
    <div className="wrap">
      <h1>Edit {one}</h1>
      <form action={saveTerm}>
        <input type="hidden" name="taxonomy" value={tax} />
        <input type="hidden" name="original" value={t.slug} />
        <table className="form-table" role="presentation">
          <tbody>
            <tr><th><label htmlFor="name">Name</label></th><td><input type="text" id="name" name="name" defaultValue={t.name} className="regular-text" required /><p className="description">The name is how it appears on your site.</p></td></tr>
            <tr><th><label htmlFor="slug">Slug</label></th><td><input type="text" id="slug" name="slug" defaultValue={t.slug} className="regular-text" /><p className="description">{tax === "category" ? "Changing the slug changes the category's URL. A 301 redirect from the old URL is added automatically." : "Lowercase letters, numbers and hyphens."}</p></td></tr>
            {tax === "category" && (
              <tr><th><label htmlFor="parent">Parent Category</label></th><td>
                <select id="parent" name="parent" defaultValue={t.parent ?? ""}><option value="">None</option>{all.filter((c) => c.slug !== t.slug).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
              </td></tr>
            )}
            <tr><th><label htmlFor="description">Description</label></th><td><textarea id="description" name="description" rows={5} className="large-text" defaultValue={t.description} /><p className="description">Used on the archive page and as its meta description.</p></td></tr>
          </tbody>
        </table>
        <div className="submit" style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <button className="button button-primary">Update</button>
          <button className="button-link button-link-delete" formAction={bulkTerms} name="bulk" value="delete">Delete</button>
          <input type="hidden" name="ids" value={t.slug} />
          <Link href={base}>← Back to {tax === "category" ? "Categories" : "Tags"}</Link>
        </div>
      </form>
    </div>
  );
}
