import { asc, eq, and } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getMenu } from "@/lib/content";
import { db, schema } from "@/lib/db";
import MenuEditor from "../../_components/MenuEditor";

export const metadata = { title: "Menus" };

export default async function Menus() {
  await requireUser("edit_theme_options");
  const e = schema.entries;
  const [primary, footer, entries, cats] = await Promise.all([
    getMenu("primary"),
    getMenu("footer"),
    db().select({ type: e.type, title: e.title, slug: e.slug }).from(e).where(and(eq(e.status, "published"))).orderBy(asc(e.title)),
    db().select({ name: schema.categories.name, slug: schema.categories.slug }).from(schema.categories).orderBy(asc(schema.categories.name)),
  ]);
  return (
    <div className="wrap">
      <h1>Menus</h1>
      <MenuEditor
        menus={{ primary, footer }}
        pages={[{ label: "Home", href: "/" }, { label: "Blog", href: "/blog/" }, ...entries.filter((x) => x.type === "page").map((x) => ({ label: x.title, href: `/${x.slug}/` }))]}
        posts={entries.filter((x) => x.type === "post").map((x) => ({ label: x.title, href: `/${x.slug}/` }))}
        categories={cats.map((c) => ({ label: c.name, href: `/${c.slug}/` }))}
      />
    </div>
  );
}
