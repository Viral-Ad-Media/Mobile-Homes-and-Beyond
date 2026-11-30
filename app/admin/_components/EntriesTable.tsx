"use client";
import Link from "next/link";
import { useState } from "react";
import { bulkEntries, quickEdit } from "@/lib/admin/actions/entries";
import { wpDate } from "@/lib/admin/util";
import { bandOf, parseKeywords } from "@/lib/seo/analyze";

type Row = {
  id: number; type: "post" | "page"; slug: string; title: string; status: string; publishedAt: string | null; updatedAt: string;
  authorName: string | null; focusKeyword: string; seoScore: number | null; categories: string[]; tags: string[]; canEdit: boolean;
};
type Term = { slug: string; name: string };

const STATE: Record<string, string> = { draft: "Draft", pending: "Pending", private: "Private", future: "Scheduled" };

export default function EntriesTable({
  rows, type, categories, tags, back, trash, canPublish, sortLink,
}: {
  rows: Row[]; type: "post" | "page"; categories: Term[]; tags: Term[]; back: string; trash: boolean; canPublish: boolean;
  sortLink: Record<string, { href: string; active: boolean; dir: string }>;
}) {
  const [checked, setChecked] = useState<number[]>([]);
  const [quick, setQuick] = useState<number | null>(null);
  const [bulk, setBulk] = useState("");
  const [bulkOpen, setBulkOpen] = useState(false);
  const all = rows.length > 0 && checked.length === rows.length;
  const catName = (s: string) => categories.find((c) => c.slug === s)?.name ?? s;
  const tagName = (s: string) => tags.find((c) => c.slug === s)?.name ?? s;
  const cols = type === "post" ? 7 : 5;
  const toggle = (id: number) => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  const head = (
    <tr>
      <td className="check-column"><input type="checkbox" aria-label="Select all" checked={all} onChange={() => setChecked(all ? [] : rows.map((r) => r.id))} /></td>
      <th className="column-title"><Link href={sortLink.title.href}>Title {sortLink.title.active ? (sortLink.title.dir === "asc" ? "▲" : "▼") : ""}</Link></th>
      <th className="column-author">Author</th>
      {type === "post" && <th className="column-categories">Categories</th>}
      {type === "post" && <th className="column-tags">Tags</th>}
      <th className="column-seo"><Link href={sortLink.seo.href}>SEO Details {sortLink.seo.active ? (sortLink.seo.dir === "asc" ? "▲" : "▼") : ""}</Link></th>
      <th className="column-date"><Link href={sortLink.date.href}>Date {sortLink.date.active ? (sortLink.date.dir === "asc" ? "▲" : "▼") : ""}</Link></th>
    </tr>
  );

  return (
    <>
      {/* Row action and quick edit forms live outside the table so they don't nest. */}
      {rows.map((r) => (
        <form key={r.id} id={`row-${r.id}`} action={bulkEntries} hidden>
          <input type="hidden" name="ids" value={r.id} />
          <input type="hidden" name="back" value={back} />
        </form>
      ))}
      <form id="quickedit" action={quickEdit} hidden><input type="hidden" name="back" value={back} /></form>

      <form action={bulkEntries}>
        <input type="hidden" name="back" value={back} />
        <div className="tablenav">
          <div className="actions">
            <label className="screen-reader-text" htmlFor="bulk-action" style={{ position: "absolute", left: -9999 }}>Select bulk action</label>
            <select id="bulk-action" name="bulk" value={bulk} onChange={(e) => { setBulk(e.target.value); setBulkOpen(e.target.value === "edit"); }}>
              <option value="">Bulk actions</option>
              {!trash && <option value="edit">Edit</option>}
              {!trash && <option value="rescore">Recalculate SEO score</option>}
              {!trash && <option value="trash">Move to Trash</option>}
              {trash && <option value="restore">Restore</option>}
              {trash && <option value="delete">Delete permanently</option>}
            </select>
            {!bulkOpen && <button className="button" disabled={!bulk || !checked.length}>Apply</button>}
          </div>
          <div className="tablenav-pages">{rows.length} item{rows.length === 1 ? "" : "s"}</div>
        </div>

        {bulkOpen && (
          <div className="postbox" style={{ marginBottom: 10 }}>
            <div className="postbox-header"><h2>Bulk Edit ({checked.length} selected)</h2></div>
            <div className="inside">
              <div className="inline-edit-grid">
                {type === "post" && (
                  <div>
                    <span className="title">Add to categories</span>
                    <ul className="cat-checklist">
                      {categories.map((c) => <li key={c.slug}><label><input type="checkbox" name="bulkCategories" value={c.slug} /> {c.name}</label></li>)}
                    </ul>
                  </div>
                )}
                {type === "post" && (
                  <div>
                    <span className="title">Remove from categories</span>
                    <ul className="cat-checklist">
                      {categories.map((c) => <li key={c.slug}><label><input type="checkbox" name="bulkRemoveCategories" value={c.slug} /> {c.name}</label></li>)}
                    </ul>
                  </div>
                )}
                <div style={{ display: "grid", gap: 10, alignContent: "start" }}>
                  {type === "post" && <label><span className="title">Add tags (comma separated)</span><input type="text" name="bulkTags" /></label>}
                  <label>
                    <span className="title">Status</span>
                    <select name="bulkStatus" defaultValue="">
                      <option value="">— No Change —</option>
                      {canPublish && <option value="published">Published</option>}
                      <option value="private">Private</option>
                      <option value="pending">Pending Review</option>
                      <option value="draft">Draft</option>
                    </select>
                  </label>
                  <label>
                    <span className="title">Table of contents</span>
                    <select name="bulkToc" defaultValue="">
                      <option value="">— No Change —</option>
                      <option value="on">Show</option>
                      <option value="off">Hide</option>
                    </select>
                  </label>
                </div>
              </div>
              <p style={{ display: "flex", gap: 8, marginBottom: 0 }}>
                <button type="button" className="button" onClick={() => { setBulk(""); setBulkOpen(false); }}>Cancel</button>
                <button className="button button-primary" disabled={!checked.length}>Update</button>
              </p>
            </div>
          </div>
        )}

        <table className="wp-list-table">
          <thead>{head}</thead>
          <tbody>
            {rows.length === 0 && <tr className="no-items"><td colSpan={cols}>No {type}s found.</td></tr>}
            {rows.map((r) =>
              quick === r.id ? (
                <tr key={r.id} className="inline-edit-row">
                  <td colSpan={cols}>
                    <fieldset>
                      <h4 style={{ fontSize: 12, textTransform: "uppercase", margin: "0 0 10px" }}>Quick Edit</h4>
                      <input type="hidden" name="id" value={r.id} form="quickedit" />
                      <div className="inline-edit-grid">
                        <div style={{ display: "grid", gap: 8 }}>
                          <label><span className="title">Title</span><input type="text" name="title" defaultValue={r.title} form="quickedit" /></label>
                          <label><span className="title">Slug</span><input type="text" name="slug" defaultValue={r.slug} form="quickedit" /></label>
                          <label><span className="title">Date</span><input type="datetime-local" name="publishedAt" defaultValue={r.publishedAt ? toLocal(r.publishedAt) : ""} form="quickedit" /></label>
                          <label>
                            <span className="title">Status</span>
                            <select name="status" defaultValue={r.status} form="quickedit">
                              {canPublish && <option value="published">Published</option>}
                              {canPublish && <option value="future">Scheduled</option>}
                              <option value="private">Private</option>
                              <option value="pending">Pending Review</option>
                              <option value="draft">Draft</option>
                            </select>
                          </label>
                        </div>
                        {type === "post" && (
                          <div>
                            <span className="title">Categories</span>
                            <ul className="cat-checklist">
                              {categories.map((c) => (
                                <li key={c.slug}><label><input type="checkbox" name="categories" value={c.slug} defaultChecked={r.categories.includes(c.slug)} form="quickedit" /> {c.name}</label></li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {type === "post" && (
                          <label style={{ alignContent: "start" }}>
                            <span className="title">Tags</span>
                            <textarea name="tags" rows={4} defaultValue={r.tags.map(tagName).join(", ")} form="quickedit" />
                          </label>
                        )}
                      </div>
                      <p style={{ display: "flex", gap: 8, marginBottom: 0 }}>
                        <button type="button" className="button" onClick={() => setQuick(null)}>Cancel</button>
                        <button className="button button-primary" form="quickedit">Update</button>
                      </p>
                    </fieldset>
                  </td>
                </tr>
              ) : (
                <tr key={r.id}>
                  <th className="check-column" scope="row">
                    <input type="checkbox" name="ids" value={r.id} checked={checked.includes(r.id)} onChange={() => toggle(r.id)} aria-label={`Select ${r.title}`} disabled={!r.canEdit} />
                  </th>
                  <td className="column-title">
                    <strong>
                      {r.canEdit && !trash ? <Link className="row-title" href={`/admin/post/${r.id}/`}>{r.title}</Link> : <span className="row-title">{r.title}</span>}
                      {STATE[r.status] && <span className="post-state"> — {STATE[r.status]}</span>}
                    </strong>
                    <div className="row-actions">
                      {r.canEdit && !trash && <span><Link href={`/admin/post/${r.id}/`}>Edit</Link></span>}
                      {r.canEdit && !trash && <span><button type="button" className="button-link" onClick={() => setQuick(r.id)}>Quick Edit</button></span>}
                      {r.canEdit && !trash && <span><button className="button-link submitdelete" form={`row-${r.id}`} name="action" value="trash">Trash</button></span>}
                      {r.canEdit && trash && <span><button className="button-link" form={`row-${r.id}`} name="action" value="restore">Restore</button></span>}
                      {r.canEdit && trash && <span><button className="button-link submitdelete" form={`row-${r.id}`} name="action" value="delete">Delete Permanently</button></span>}
                      {!trash && <span><a href={`/${r.slug}/`} target="_blank" rel="noreferrer">{r.status === "published" ? "View" : "Preview"}</a></span>}
                    </div>
                  </td>
                  <td className="column-author">{r.authorName ?? "—"}</td>
                  {type === "post" && (
                    <td className="column-categories">
                      {r.categories.length ? r.categories.map((c, i) => <span key={c}>{i > 0 && ", "}<Link href={`/admin/posts/?category=${c}`}>{catName(c)}</Link></span>) : "—"}
                    </td>
                  )}
                  {type === "post" && (
                    <td className="column-tags">
                      {r.tags.length ? r.tags.map((t, i) => <span key={t}>{i > 0 && ", "}<Link href={`/admin/posts/?tag=${t}`}>{tagName(t)}</Link></span>) : "—"}
                    </td>
                  )}
                  <td className="column-seo">
                    {parseKeywords(r.focusKeyword)[0] && r.seoScore != null ? (
                      <>
                        <span className={`rm-badge ${bandOf(r.seoScore)}`}>{r.seoScore} / 100</span>
                        <span className="rm-kw">{parseKeywords(r.focusKeyword)[0]}</span>
                      </>
                    ) : (
                      <span className="rm-badge none">Not set</span>
                    )}
                  </td>
                  <td className="column-date">
                    {r.status === "published" ? "Published" : r.status === "future" ? "Scheduled" : "Last Modified"}
                    <br />
                    {wpDate(r.status === "published" || r.status === "future" ? r.publishedAt : r.updatedAt)}
                  </td>
                </tr>
              ),
            )}
          </tbody>
          <tfoot>{head}</tfoot>
        </table>
      </form>
    </>
  );
}

function toLocal(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
