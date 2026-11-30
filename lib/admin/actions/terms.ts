"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { RESERVED_SLUGS, SLUG_RE, slugify } from "@/lib/admin/util";
import { db, schema } from "@/lib/db";
import { plainText } from "@/lib/sanitize.mjs";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const go = (path: string, msg: string) => redirect(`${path}?message=${encodeURIComponent(msg)}`);

/** Add or edit a category or tag. form: taxonomy=category|tag, original (slug when editing), name, slug, description, parent */
export async function saveTerm(form: FormData) {
  await requireUser("manage_categories");
  const tax = str(form, "taxonomy") === "tag" ? "tag" : "category";
  const back = tax === "tag" ? "/admin/tags/" : "/admin/categories/";
  const name = plainText(str(form, "name"));
  const slug = slugify(str(form, "slug") || name);
  const original = str(form, "original");
  const description = plainText(str(form, "description"));
  if (!name) go(back, "A name is required.");
  if (!SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) go(back, "That slug can't be used.");

  if (tax === "category") {
    const t = schema.categories;
    // Category URLs share the /slug/ space with posts and pages.
    const clash = await db().select({ id: schema.entries.id }).from(schema.entries).where(eq(schema.entries.slug, slug));
    if (clash.length) go(back, `/${slug}/ is already used by a post or page.`);
    const parent = str(form, "parent") || null;
    if (original) {
      if (original !== slug) {
        // Create the new slug, move posts over, drop the old one (works even without ON UPDATE CASCADE).
        await db().insert(t).values({ slug, name, description, parent }).onConflictDoNothing();
        const links = await db().select().from(schema.entryCategories).where(eq(schema.entryCategories.categorySlug, original));
        if (links.length) await db().insert(schema.entryCategories).values(links.map((l) => ({ ...l, categorySlug: slug }))).onConflictDoNothing();
        await db().update(t).set({ parent: slug }).where(eq(t.parent, original));
        await db().delete(t).where(eq(t.slug, original));
        await db().insert(schema.redirects).values({ source: `/${original}/`, destination: `/${slug}/`, code: 301 }).onConflictDoNothing();
      }
      await db().update(t).set({ name, description, parent: parent === slug ? null : parent }).where(eq(t.slug, slug));
    } else {
      const exists = await db().select().from(t).where(eq(t.slug, slug));
      if (exists.length) go(back, "A category with that slug already exists.");
      await db().insert(t).values({ slug, name, description, parent });
    }
  } else {
    const t = schema.tags;
    if (original) {
      if (original !== slug) {
        await db().insert(t).values({ slug, name, description }).onConflictDoNothing();
        const links = await db().select().from(schema.entryTags).where(eq(schema.entryTags.tagSlug, original));
        if (links.length) await db().insert(schema.entryTags).values(links.map((l) => ({ ...l, tagSlug: slug }))).onConflictDoNothing();
        await db().delete(t).where(eq(t.slug, original));
      }
      await db().update(t).set({ name, description }).where(eq(t.slug, slug));
    } else {
      const exists = await db().select().from(t).where(eq(t.slug, slug));
      if (exists.length) go(back, "A tag with that slug already exists.");
      await db().insert(t).values({ slug, name, description });
    }
  }
  revalidatePath("/", "layout");
  go(back, original ? `${tax === "tag" ? "Tag" : "Category"} updated.` : `${tax === "tag" ? "Tag" : "Category"} added.`);
}

/** Delete one or many (bulk). Also "merge" for tags/categories: move posts to a target term then delete. */
export async function bulkTerms(form: FormData) {
  await requireUser("manage_categories");
  const tax = str(form, "taxonomy") === "tag" ? "tag" : "category";
  const back = tax === "tag" ? "/admin/tags/" : "/admin/categories/";
  const action = str(form, "bulk");
  const slugs = form.getAll("ids").map(String).filter(Boolean);
  if (!slugs.length) go(back, "Select at least one item.");
  if (action === "merge") {
    const target = str(form, "mergeInto");
    if (!target || slugs.includes(target)) go(back, "Choose a different term to merge into.");
    if (tax === "category") {
      const links = await db().select().from(schema.entryCategories).where(inArray(schema.entryCategories.categorySlug, slugs));
      if (links.length) await db().insert(schema.entryCategories).values(links.map((l) => ({ ...l, categorySlug: target }))).onConflictDoNothing();
      for (const s of slugs) await db().insert(schema.redirects).values({ source: `/${s}/`, destination: `/${target}/` }).onConflictDoNothing();
    } else {
      const links = await db().select().from(schema.entryTags).where(inArray(schema.entryTags.tagSlug, slugs));
      if (links.length) await db().insert(schema.entryTags).values(links.map((l) => ({ ...l, tagSlug: target }))).onConflictDoNothing();
    }
  }
  if (action === "delete" || action === "merge") {
    if (tax === "category") await db().delete(schema.categories).where(inArray(schema.categories.slug, slugs));
    else await db().delete(schema.tags).where(inArray(schema.tags.slug, slugs));
    revalidatePath("/", "layout");
    go(back, `${slugs.length} ${tax === "tag" ? "tag" : "categor"}${slugs.length > 1 ? (tax === "tag" ? "s" : "ies") : tax === "tag" ? "" : "y"} ${action === "merge" ? "merged" : "deleted"}.`);
  }
  go(back, "Nothing to do.");
}

/** Editor sidebar: "+ Add New Category" */
export async function addCategoryJson(name: string, parent: string | null): Promise<{ slug?: string; name?: string; error?: string }> {
  await requireUser("manage_categories");
  const clean = plainText(name);
  const slug = slugify(clean);
  if (!clean || !SLUG_RE.test(slug) || RESERVED_SLUGS.has(slug)) return { error: "Enter a valid category name." };
  const clash = await db().select({ id: schema.entries.id }).from(schema.entries).where(eq(schema.entries.slug, slug));
  if (clash.length) return { error: `/${slug}/ is already used by a post or page.` };
  await db().insert(schema.categories).values({ slug, name: clean, parent: parent || null }).onConflictDoNothing();
  revalidatePath("/", "layout");
  return { slug, name: clean };
}
