import { ROLE_LABELS } from "@/lib/admin/caps";
import { createUser, updateUser } from "@/lib/admin/actions/users";
import { ROLES, type Role } from "@/lib/db/schema";

/** Add New User, Edit User and Profile share this form. */
export default function UserForm({
  mode, user, canSetRole,
}: { mode: "new" | "edit" | "profile"; user?: { id: string; name: string; email: string; role: Role; bio: string | null }; canSetRole: boolean }) {
  return (
    <form action={mode === "new" ? createUser : updateUser}>
      {user && mode === "edit" && <input type="hidden" name="id" value={user.id} />}
      <h2>Name</h2>
      <table className="form-table" role="presentation">
        <tbody>
          <tr><th><label htmlFor="name">Display name</label></th><td><input id="name" name="name" type="text" className="regular-text" defaultValue={user?.name} required={mode !== "new"} /></td></tr>
          {canSetRole && (
            <tr><th><label htmlFor="role">Role</label></th><td>
              <select id="role" name="role" defaultValue={user?.role ?? "author"}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}</select>
            </td></tr>
          )}
        </tbody>
      </table>
      <h2>Contact Info</h2>
      <table className="form-table" role="presentation">
        <tbody>
          <tr><th><label htmlFor="email">Email (required)</label></th><td><input id="email" name="email" type="email" className="regular-text" defaultValue={user?.email} required /></td></tr>
        </tbody>
      </table>
      {mode !== "new" && (
        <>
          <h2>About {mode === "profile" ? "Yourself" : "the user"}</h2>
          <table className="form-table" role="presentation">
            <tbody>
              <tr><th><label htmlFor="bio">Biographical Info</label></th><td><textarea id="bio" name="bio" rows={5} className="large-text" defaultValue={user?.bio ?? ""} /><p className="description">Shown in the author box on posts.</p></td></tr>
            </tbody>
          </table>
        </>
      )}
      <h2>Account Management</h2>
      <table className="form-table" role="presentation">
        <tbody>
          <tr><th><label htmlFor="password">{mode === "new" ? "Password" : "New Password"}</label></th><td>
            <input id="password" name="password" type="password" className="regular-text" autoComplete="new-password" minLength={10} required={mode === "new"} />
            <p className="description">At least 10 characters.{mode !== "new" && " Leave blank to keep the current password."}</p>
          </td></tr>
          {mode !== "new" && (
            <tr><th><label htmlFor="password2">Repeat New Password</label></th><td><input id="password2" name="password2" type="password" className="regular-text" autoComplete="new-password" /></td></tr>
          )}
        </tbody>
      </table>
      <p className="submit"><button className="button button-primary">{mode === "new" ? "Add New User" : mode === "profile" ? "Update Profile" : "Update User"}</button></p>
    </form>
  );
}
