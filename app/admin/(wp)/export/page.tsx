import { requireUser } from "@/lib/auth";

export const metadata = { title: "Export" };

export default async function Export() {
  await requireUser("export");
  return (
    <div className="wrap">
      <h1>Export</h1>
      <p>Download a file with your posts, pages, categories, tags, SEO settings and affiliate products. Use it as a backup or to move content.</p>
      <form action="/api/admin/export/" method="get" className="postbox" style={{ maxWidth: 640, marginTop: 12 }}>
        <div className="postbox-header"><h2>Choose what to export</h2></div>
        <div className="inside" style={{ display: "grid", gap: 6 }}>
          <label><input type="radio" name="content" value="all" defaultChecked /> All content</label>
          <label><input type="radio" name="content" value="post" /> Posts</label>
          <label><input type="radio" name="content" value="page" /> Pages</label>
          <h3 style={{ fontSize: 14, margin: "12px 0 4px" }}>Format</h3>
          <label><input type="radio" name="format" value="wxr" defaultChecked /> WordPress XML (WXR), which WordPress can import</label>
          <label><input type="radio" name="format" value="json" /> JSON, which this admin can import</label>
          <p className="submit"><button className="button button-primary">Download Export File</button></p>
        </div>
      </form>
    </div>
  );
}
