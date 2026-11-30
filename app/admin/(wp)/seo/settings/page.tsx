import { requireUser } from "@/lib/auth";
import { saveSeoSettings } from "@/lib/admin/actions/site";
import { getSeoSettings } from "@/lib/content";

export const metadata = { title: "Titles & Meta" };

export default async function SeoSettings() {
  await requireUser("manage_options");
  const s = await getSeoSettings();
  return (
    <div className="wrap">
      <h1>Titles &amp; Meta</h1>
      <form action={saveSeoSettings}>
        <table className="form-table" role="presentation">
          <tbody>
            <tr><th><label htmlFor="separator">Separator character</label></th><td>
              <select id="separator" name="separator" defaultValue={s.separator}>{["|", "-", "–", "—", "•", "·", "»"].map((c) => <option key={c} value={c}>{c}</option>)}</select>
              <p className="description">Used between the post title and the site name when a post has no custom SEO title.</p>
            </td></tr>
            <tr><th><label htmlFor="defaultImage">Default social image</label></th><td><input id="defaultImage" name="defaultImage" className="regular-text" defaultValue={s.defaultImage} placeholder="/wp-content/uploads/…" /><p className="description">Shown on Facebook, X and LinkedIn when a post has no featured image. Copy a URL from the Media Library.</p></td></tr>
            <tr><th><label htmlFor="publisher">Publisher name</label></th><td><input id="publisher" name="publisher" className="regular-text" defaultValue={s.publisher} /><p className="description">Used in the Article schema that tells Google who publishes the site.</p></td></tr>
            <tr><th><label htmlFor="publisherLogo">Publisher logo URL</label></th><td><input id="publisherLogo" name="publisherLogo" className="regular-text" defaultValue={s.publisherLogo} /></td></tr>
            <tr><th><label htmlFor="minScore">Target SEO score</label></th><td><input id="minScore" name="minScore" type="number" min={0} max={100} className="small-text" defaultValue={s.minScore} /><p className="description">Posts below this score are flagged in the SEO Analyzer and before publishing.</p></td></tr>
          </tbody>
        </table>
        <p className="submit"><button className="button button-primary">Save Changes</button></p>
      </form>
    </div>
  );
}
