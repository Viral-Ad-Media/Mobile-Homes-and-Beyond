import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import UserForm from "../../../_components/UserForm";

export const metadata = { title: "Edit User" };

export default async function EditUser({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser("edit_users");
  const { id } = await params;
  if (id === me.id) redirect("/admin/profile/");
  const [u] = await db().select().from(schema.user).where(eq(schema.user.id, id));
  if (!u) notFound();
  return (
    <div className="wrap">
      <h1 className="wp-heading">Edit User {u.name}</h1>
      <Link href="/admin/users/new/" className="page-title-action">Add New User</Link>
      <hr className="wp-header-end" />
      <p><Link href="/admin/users/">← Back to Users</Link></p>
      <UserForm mode="edit" user={{ id: u.id, name: u.name, email: u.email, role: u.role, bio: u.bio }} canSetRole />
    </div>
  );
}
