import { requireUser } from "@/lib/auth";
import { deleteRedirects, saveRedirect } from "@/lib/admin/actions/site";
import { listRedirects } from "@/lib/admin/queries";
import { timeAgo } from "@/lib/admin/util";

export const metadata = { title: "Redirections" };

const TYPES: Record<number, string> = { 301: "301 Permanent Move", 302: "302 Temporary Move", 307: "307 Temporary Redirect", 410: "410 Content Deleted" };

export default async function Redirects({ searchParams }: { searchParams: Promise<{ edit?: string; s?: string }> }) {
  await requireUser("manage_options");
  const sp = await searchParams;
  const all = await listRedirects();
  const q = sp.s?.toLowerCase();
  const rows = q ? all.filter((r) => r.source.includes(q) || r.destination.toLowerCase().includes(q)) : all;
  const editing = all.find((r) => r.id === Number(sp.edit));
  return (
    <div className="wrap">
      <h1>Redirections</h1>
      <p className="description">Send visitors and search engines from an old URL to a new one. Changing a post&apos;s or category&apos;s slug adds a redirect here automatically. New and edited redirects go live within a minute.</p>
      <div className="postbox" style={{ marginTop: 12 }}>
        <div className="postbox-header"><h2>{editing ? "Edit redirect" : "Add New"}</h2></div>
        <div className="inside">
          <form action={saveRedirect}>
            {editing && <input type="hidden" name="id" value={editing.id} />}
            <table className="form-table" role="presentation">
              <tbody>
                <tr><th><label htmlFor="source">Source URL</label></th><td><input id="source" name="source" className="regular-text" defaultValue={editing?.source} placeholder="/old-post-slug/" required /></td></tr>
                <tr><th><label htmlFor="destination">Destination URL</label></th><td><input id="destination" name="destination" className="regular-text" defaultValue={editing?.destination} placeholder="/new-post-slug/ or https://…" /><p className="description">Leave empty for 410 Content Deleted.</p></td></tr>
                <tr><th>Redirection Type</th><td style={{ display: "grid", gap: 4 }}>
                  {Object.entries(TYPES).map(([c, l]) => <label key={c}><input type="radio" name="code" value={c} defaultChecked={(editing?.code ?? 301) === Number(c)} /> {l}</label>)}
                </td></tr>
              </tbody>
            </table>
            <p className="submit"><button className="button button-primary">{editing ? "Update Redirection" : "Add Redirection"}</button> {editing && <a href="/admin/redirects/" className="button">Cancel</a>}</p>
          </form>
        </div>
      </div>
      <form className="search-box" action="/admin/redirects/">
        <input type="search" name="s" defaultValue={sp.s} aria-label="Search redirections" />
        <button className="button">Search</button>
      </form>
      <form action={deleteRedirects}>
        <div className="tablenav"><div className="actions"><button className="button">Delete selected</button></div><div className="tablenav-pages">{rows.length} items</div></div>
        <table className="wp-list-table widefat striped">
          <thead><tr><td className="check-column" /><th>From</th><th>To</th><th>Type</th><th style={{ width: 70 }}>Hits</th><th>Last accessed</th></tr></thead>
          <tbody>
            {rows.length === 0 && <tr className="no-items"><td colSpan={6}>No redirections yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <th className="check-column"><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.source}`} /></th>
                <td><strong><a href={`/admin/redirects/?edit=${r.id}`}>{r.source}</a></strong><div className="row-actions"><a href={`/admin/redirects/?edit=${r.id}`}>Edit</a> | <a href={r.source} target="_blank" rel="noreferrer">Test</a></div></td>
                <td>{r.destination || "—"}</td>
                <td>{r.code}</td>
                <td>{r.hits}</td>
                <td>{r.lastHitAt ? timeAgo(r.lastHitAt) : "Never"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </div>
  );
}
