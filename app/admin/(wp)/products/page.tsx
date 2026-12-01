import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { deleteProduct } from "@/lib/admin/actions/products";
import { listProducts } from "@/lib/admin/queries";
import { wpDate } from "@/lib/admin/util";

export const metadata = { title: "Affiliate Products" };

export default async function Products() {
  await requireUser("manage_products");
  const rows = await listProducts();
  return (
    <div className="wrap">
      <h1 className="wp-heading">Affiliate Products</h1>
      <Link href="/admin/products/new/" className="page-title-action">Add New Product</Link>
      <hr className="wp-header-end" />
      <p className="description">
        Save products here once, then insert them into any post from the editor&apos;s <strong>Add Product</strong> button. Each product box links its image,
        title and button to the product URL with <code>rel=&quot;nofollow sponsored&quot;</code>, as Google asks for affiliate links.
      </p>
      <table className="wp-list-table widefat striped" style={{ marginTop: 12 }}>
        <thead><tr><th style={{ width: 70 }}>Image</th><th>Name</th><th>Price</th><th>Rating</th><th>Layout</th><th>Modified</th></tr></thead>
        <tbody>
          {rows.length === 0 && <tr className="no-items"><td colSpan={6}>No products yet. <Link href="/admin/products/new/">Add your first product</Link>.</td></tr>}
          {rows.map((p) => (
            <tr key={p.id}>
              <td>{p.image ? <img src={p.image} alt="" className="product-thumb" /> : <span className="product-thumb" style={{ display: "inline-block" }} />}</td>
              <td>
                <strong><Link href={`/admin/products/${p.id}/`}>{p.name}</Link></strong>
                {p.badge && <span className="description"> — {p.badge}</span>}
                <div className="row-actions">
                  <Link href={`/admin/products/${p.id}/`}>Edit</Link> |{" "}
                  <a href={p.url} target="_blank" rel="nofollow sponsored noopener noreferrer">Visit link</a> |{" "}
                  <form action={deleteProduct} style={{ display: "inline" }}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className="button-link button-link-delete">Delete</button>
                  </form>
                </div>
              </td>
              <td>{p.price || "—"}</td>
              <td>{p.rating ? `★ ${p.rating}` : "—"}</td>
              <td style={{ textTransform: "capitalize" }}>{p.layout}{p.accent ? `, ${p.accent}` : ""}{p.featured ? ", featured" : ""}</td>
              <td>{wpDate(p.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
