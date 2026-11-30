import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/admin/caps";
import { db, schema } from "@/lib/db";
import UserForm from "../../_components/UserForm";

export const metadata = { title: "Profile" };

export default async function Profile() {
  const me = await requireUser("read");
  const [u] = await db().select().from(schema.user).where(eq(schema.user.id, me.id));
  return (
    <div className="wrap">
      <h1>Profile</h1>
      <p className="description">Your role: <strong>{ROLE_LABELS[me.role]}</strong></p>
      <UserForm mode="profile" user={{ id: u.id, name: u.name, email: u.email, role: u.role, bio: u.bio }} canSetRole={false} />
    </div>
  );
}
