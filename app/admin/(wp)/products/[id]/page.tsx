import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { blobEnabled } from "@/lib/admin/actions/media";
import { db, schema } from "@/lib/db";
import ProductScreen from "../../../_components/ProductScreen";

export const metadata = { title: "Edit Product" };

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  await requireUser("manage_products");
  const { id } = await params;
  const [p] = await db().select().from(schema.affiliateProducts).where(eq(schema.affiliateProducts.id, Number(id) || 0));
  if (!p) notFound();
  return (
    <div className="wrap">
      <h1 className="wp-heading">Edit Product</h1>
      <Link href="/admin/products/new/" className="page-title-action">Add New Product</Link>
      <hr className="wp-header-end" />
      <p className="description">Changes here update the saved product. Product boxes already inserted in posts keep their own copy; click a box in the editor to update it.</p>
      <ProductScreen
        blob={await blobEnabled()}
        initial={{
          id: p.id, name: p.name, url: p.url, image: p.image, imageAlt: p.name, price: p.price, rating: p.rating ? String(p.rating) : "",
          badge: p.badge, description: p.description, pros: p.pros, buttonText: p.buttonText, layout: p.layout, accent: p.accent, featured: p.featured,
        }}
      />
    </div>
  );
}
