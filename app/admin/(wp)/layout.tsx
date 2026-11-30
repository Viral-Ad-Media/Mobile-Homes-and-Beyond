import { and, count, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/content";
import { db, schema } from "@/lib/db";
import AdminShell from "../_components/AdminShell";

export default async function WpLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("read");
  const [settings, [{ n }]] = await Promise.all([
    getSettings(),
    db().select({ n: count() }).from(schema.entries).where(and(eq(schema.entries.status, "pending"), eq(schema.entries.type, "post"))),
  ]);
  return (
    <AdminShell user={{ name: user.name, role: user.role }} siteName={settings.name} pending={user.role === "administrator" || user.role === "editor" ? n : 0}>
      {children}
    </AdminShell>
  );
}
