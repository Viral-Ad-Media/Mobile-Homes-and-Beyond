import { saveGeneralSettings } from "@/lib/admin/actions/site";
import type { GeneralSettings } from "@/lib/content";

/** General and Reading tabs save one settings object, so each tab carries the other's values. */
export default function SettingsForm({ tab, s, siteUrl }: { tab: "general" | "reading"; s: GeneralSettings; siteUrl: string }) {
  return (
    <form action={saveGeneralSettings}>
      <input type="hidden" name="tab" value={tab === "reading" ? "reading" : ""} />
      {tab === "general" ? (
        <>
          <input type="hidden" name="postsPerPage" value={s.postsPerPage} />
          {s.discourageSearch && <input type="hidden" name="discourageSearch" value="on" />}
          <table className="form-table" role="presentation">
            <tbody>
              <tr><th><label htmlFor="name">Site Title</label></th><td><input id="name" name="name" className="regular-text" defaultValue={s.name} /></td></tr>
              <tr><th><label htmlFor="tagline">Tagline</label></th><td><input id="tagline" name="tagline" className="regular-text" defaultValue={s.tagline} /><p className="description">In a few words, explain what this site is about. Also used as the home page meta description.</p></td></tr>
              <tr><th>Site Address (URL)</th><td><code>{siteUrl}</code><p className="description">Set with the NEXT_PUBLIC_SITE_URL environment variable in Vercel.</p></td></tr>
            </tbody>
          </table>
        </>
      ) : (
        <>
          <input type="hidden" name="name" value={s.name} />
          <input type="hidden" name="tagline" value={s.tagline} />
          <table className="form-table" role="presentation">
            <tbody>
              <tr><th><label htmlFor="ppp">Blog pages show at most</label></th><td><input id="ppp" name="postsPerPage" type="number" min={1} max={100} className="small-text" defaultValue={s.postsPerPage} /> posts</td></tr>
              <tr><th>Search engine visibility</th><td>
                <label><input type="checkbox" name="discourageSearch" defaultChecked={s.discourageSearch} /> Discourage search engines from indexing this site</label>
                <p className="description">It is up to search engines to honor this request. Leave this off on the live site.</p>
              </td></tr>
            </tbody>
          </table>
        </>
      )}
      <p className="submit"><button className="button button-primary">Save Changes</button></p>
    </form>
  );
}
