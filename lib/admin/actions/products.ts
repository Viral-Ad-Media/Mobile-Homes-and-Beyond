"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { plainText } from "@/lib/sanitize.mjs";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export type ProductInput = {
  id?: number;
  name: string; url: string; image: string; price: string; rating: string; badge: string;
  description: string; pros: string; buttonText: string; layout: string; accent: string; featured: boolean;
};

const LAYOUTS = ["horizontal", "card", "compact"];
const ACCENTS = ["", "yellow", "dark"];

function clean(p: ProductInput) {
  const url = p.url.trim();
  if (!/^https?:\/\//i.test(url)) throw new Error("The product URL must start with http:// or https://");
  const rating = p.rating ? Math.max(0, Math.min(5, Number(p.rating))) : null;
  return {
    name: plainText(p.name) || "Product",
    url,
    image: p.image.trim(),
    price: plainText(p.price),
    rating: rating === null || Number.isNaN(rating) ? null : rating.toFixed(1),
    badge: plainText(p.badge),
    description: plainText(p.description),
    pros: p.pros.split("\n").map((l) => plainText(l)).filter(Boolean).join("\n"),
    buttonText: plainText(p.buttonText) || "Check price",
    layout: LAYOUTS.includes(p.layout) ? p.layout : "horizontal",
    accent: ACCENTS.includes(p.accent) ? p.accent : "",
    featured: Boolean(p.featured),
    updatedAt: new Date(),
  };
}

/** Used by the editor's product designer ("Save to library"). */
export async function saveProductJson(p: ProductInput): Promise<{ id?: number; error?: string }> {
  await requireUser("manage_products");
  try {
    const values = clean(p);
    if (p.id) {
      await db().update(schema.affiliateProducts).set(values).where(eq(schema.affiliateProducts.id, p.id));
      return { id: p.id };
    }
    const [row] = await db().insert(schema.affiliateProducts).values(values).returning({ id: schema.affiliateProducts.id });
    revalidatePath("/admin/products/");
    return { id: row.id };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function deleteProduct(form: FormData) {
  await requireUser("manage_products");
  const id = Number(form.get("id"));
  if (id) await db().delete(schema.affiliateProducts).where(eq(schema.affiliateProducts.id, id));
  redirect("/admin/products/?message=Product+deleted.");
}

export async function saveProductForm(form: FormData) {
  await requireUser("manage_products");
  const r = await saveProductJson({
    id: Number(form.get("id")) || undefined,
    name: str(form, "name"), url: str(form, "url"), image: str(form, "image"), price: str(form, "price"),
    rating: str(form, "rating"), badge: str(form, "badge"), description: str(form, "description"), pros: String(form.get("pros") ?? ""),
    buttonText: str(form, "buttonText"), layout: str(form, "layout"), accent: str(form, "accent"), featured: form.get("featured") === "on",
  });
  if (r.error) redirect(`/admin/products/?message=${encodeURIComponent(r.error)}`);
  redirect(`/admin/products/?message=${encodeURIComponent("Product saved.")}`);
}

export async function getProductLibrary() {
  await requireUser("edit_posts");
  const { listProducts } = await import("@/lib/admin/queries");
  return (await listProducts()).map((p) => ({ ...p, rating: p.rating ? String(p.rating) : "", updatedAt: p.updatedAt.toISOString() }));
}
