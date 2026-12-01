import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { can, ROLE_LABELS } from "@/lib/admin/caps";
import { bulkUsers } from "@/lib/admin/actions/users";
import { listUsers } from "@/lib/admin/queries";
import { ROLES } from "@/lib/db/schema";

export const metadata = { title: "Users" };

export default async function Users({ searchParams }: { searchParams: Promise<{ role?: string; s?: string }> }) {
  const me = await requireUser("list_users");
  const sp = await searchParams;
  const all = await listUsers();
  const q = sp.s?.toLowerCase();
  const rows = all.filter((u) => (!sp.role || u.role === sp.role) && (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)));
  const editable = can(me.role, "edit_users");
  return (
    <div className="wrap">
      <h1 className="wp-heading">Users</h1>
      {editable && <Link href="/admin/users/new/" className="page-title-action">Add New User</Link>}
      <hr className="wp-header-end" />
      <ul className="subsubsub">
        <li><Link href="/admin/users/" className={!sp.role ? "current" : undefined}>All <span className="count">({all.length})</span></Link></li>
        {ROLES.map((r) => {
          const n = all.filter((u) => u.role === r).length;
          return n ? <li key={r}><Link href={`/admin/users/?role=${r}`} className={sp.role === r ? "current" : undefined}>{ROLE_LABELS[r]} <span className="count">({n})</span></Link></li> : null;
        })}
      </ul>
      <form className="search-box" action="/admin/users/">
        <input type="search" name="s" defaultValue={sp.s} aria-label="Search users" />
        <button className="button">Search Users</button>
      </form>
      <form action={bulkUsers}>
        {editable && (
          <div className="tablenav">
            <div className="actions">
              <select name="bulk" aria-label="Bulk actions" defaultValue="">
                <option value="">Bulk actions</option>
                <option value="delete">Delete</option>
                {ROLES.map((r) => <option key={r} value={`role:${r}`}>Change role to {ROLE_LABELS[r]}</option>)}
              </select>
              <label>When deleting, give their posts to{" "}
                <select name="reassign" defaultValue={me.id}>{all.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>
              </label>
              <button className="button">Apply</button>
            </div>
          </div>
        )}
        <table className="wp-list-table widefat striped">
          <thead><tr>{editable && <td className="check-column" />}<th>Username</th><th>Email</th><th>Role</th><th style={{ width: 70 }}>Posts</th></tr></thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                {editable && <th className="check-column">{u.id !== me.id && <input type="checkbox" name="ids" value={u.id} aria-label={`Select ${u.name}`} />}</th>}
                <td>
                  <span className="avatar" style={{ display: "inline-grid", placeItems: "center", width: 32, height: 32, borderRadius: "50%", background: "#2271b1", color: "#fff", marginRight: 8, verticalAlign: "middle" }}>{u.name.slice(0, 1).toUpperCase()}</span>
                  <strong>{editable || u.id === me.id ? <Link href={u.id === me.id ? "/admin/profile/" : `/admin/users/${u.id}/`}>{u.name}</Link> : u.name}</strong>
                  {u.id === me.id && <span className="description"> (you)</span>}
                </td>
                <td><a href={`mailto:${u.email}`}>{u.email}</a></td>
                <td>{ROLE_LABELS[u.role]}</td>
                <td>{u.posts ? <Link href={`/admin/posts/`}>{u.posts}</Link> : 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
      <h2 style={{ marginTop: 24 }}>What each role can do</h2>
      <ul className="description">
        <li><strong>Administrator</strong>: everything, including settings, users, import and export.</li>
        <li><strong>Editor</strong>: publish and manage all posts and pages, categories, media and affiliate products.</li>
        <li><strong>Author</strong>: write, publish and upload media for their own posts.</li>
        <li><strong>Contributor</strong>: write their own posts and submit them for review, but can&apos;t publish.</li>
        <li><strong>Subscriber</strong>: can only sign in and manage their profile.</li>
      </ul>
    </div>
  );
}
