import { requireUser } from "@/lib/auth";
import { importFile } from "@/lib/admin/actions/tools";

export const metadata = { title: "Import" };

export default async function Import() {
  await requireUser("import");
  return (
    <div className="wrap">
      <h1>Import</h1>
      <p>Bring posts and pages in from another site. Two kinds of file work:</p>
      <ul style={{ listStyle: "disc", paddingLeft: 20 }}>
        <li><strong>WordPress export (.xml)</strong> from WordPress → Tools → Export. Posts, pages, categories, tags and Rank Math focus keywords, titles and descriptions come across.</li>
        <li><strong>Export from this admin (.json)</strong>, for moving content between copies of this site or restoring a backup.</li>
      </ul>
      <div className="postbox" style={{ maxWidth: 640, marginTop: 12 }}>
        <div className="postbox-header"><h2>Upload file and import</h2></div>
        <div className="inside">
          <form action={importFile}>
            <p><input type="file" name="file" accept=".xml,.json,application/xml,text/xml,application/json" required aria-label="File to import" /></p>
            <p className="description">Maximum size: 4 MB. Images are not downloaded: their URLs are kept as they are.</p>
            <fieldset style={{ border: 0, padding: 0, margin: "12px 0", display: "grid", gap: 4 }}>
              <legend><strong>If a post with the same slug already exists</strong></legend>
              <label><input type="radio" name="mode" value="skip" defaultChecked /> Skip it (safe)</label>
              <label><input type="radio" name="mode" value="overwrite" /> Overwrite it with the imported version (a revision of the old one is kept)</label>
            </fieldset>
            <p className="submit"><button className="button button-primary">Upload file and import</button></p>
          </form>
        </div>
      </div>
    </div>
  );
}
