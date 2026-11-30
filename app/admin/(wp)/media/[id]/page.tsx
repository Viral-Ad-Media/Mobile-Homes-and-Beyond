import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { blobEnabled, deleteMedia, updateMedia } from "@/lib/admin/actions/media";
import { wpDate } from "@/lib/admin/util";
import { db, schema } from "@/lib/db";
import ImageEditor from "../../../_components/ImageEditor";

export const metadata = { title: "Edit Media" };

export default async function EditMedia({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  await requireUser("upload_files");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [m] = await db().select().from(schema.media).where(eq(schema.media.id, Number(id) || 0));
  if (!m) notFound();
  const isImage = m.mime.startsWith("image/") && !m.mime.includes("svg");
  const used = await db().select({ id: schema.entries.id, title: schema.entries.title }).from(schema.entries)
    .where(eq(schema.entries.featuredImage, m.url)).limit(5);

  return (
    <div className="wrap">
      <h1 className="wp-heading">Edit Media</h1>
      <Link href="/admin/media/new/" className="page-title-action">Add New Media File</Link>
      <hr className="wp-header-end" />
      {sp.edit && isImage ? (
        <ImageEditor id={m.id} url={m.url} filename={m.filename} mime={m.mime} blob={await blobEnabled()} />
      ) : (
        <div className="post-body">
          <div className="post-body-content">
            <form action={updateMedia} id="media-form">
              <input type="hidden" name="id" value={m.id} />
              <div className="titlewrap"><input type="text" name="title" defaultValue={m.title} aria-label="Title" placeholder="Title" /></div>
              <div className="postbox" style={{ padding: 16, textAlign: "center" }}>
                {m.mime.startsWith("image/") ? (
                  <img src={m.url} alt={m.alt} style={{ maxWidth: "100%", maxHeight: 500 }} />
                ) : m.mime.startsWith("video/") ? (
                  <video src={m.url} controls style={{ maxWidth: "100%" }} />
                ) : (
                  <a href={m.url} target="_blank" rel="noreferrer">{m.filename}</a>
                )}
                {isImage && <p><Link href={`/admin/media/${m.id}/?edit=1`} className="button">Edit Image</Link> <span className="description">Crop, rotate, flip or scale</span></p>}
              </div>
              <div className="postbox" style={{ padding: 12 }}>
                <p className="form-field"><label htmlFor="alt"><strong>Alternative Text</strong></label>
                  <textarea id="alt" name="alt" rows={2} defaultValue={m.alt} />
                  <span className="description">Describe the image for people who can't see it. Rank Math checks that images use your focus keyword in their alt text.</span></p>
                <p className="form-field"><label htmlFor="caption"><strong>Caption</strong></label><textarea id="caption" name="caption" rows={3} defaultValue={m.caption} /></p>
              </div>
            </form>
          </div>
          <div className="side-sortables">
            <div className="postbox">
              <div className="postbox-header"><h2>Save</h2></div>
              <div className="inside">
                <div className="misc-pub-section">Uploaded on: <strong>{wpDate(m.uploadedAt)}</strong></div>
                <div className="misc-pub-section">File URL: <input type="text" readOnly value={m.url} style={{ width: "100%" }} aria-label="File URL" /></div>
                <div className="misc-pub-section">File name: <strong>{m.filename}</strong></div>
                <div className="misc-pub-section">File type: <strong>{m.mime}</strong></div>
                {m.size != null && <div className="misc-pub-section">File size: <strong>{m.size > 1048576 ? `${(m.size / 1048576).toFixed(1)} MB` : `${Math.round(m.size / 1024)} KB`}</strong></div>}
                {m.width && <div className="misc-pub-section">Dimensions: <strong>{m.width} by {m.height} pixels</strong></div>}
                {used.length > 0 && <div className="misc-pub-section">Featured image of: {used.map((u, i) => <span key={u.id}>{i ? ", " : ""}<Link href={`/admin/post/${u.id}/`}>{u.title}</Link></span>)}</div>}
              </div>
              <div className="submit" style={{ display: "flex", justifyContent: "space-between", padding: 10, background: "#f6f7f7", borderTop: "1px solid #dcdcde" }}>
                <form action={deleteMedia}><input type="hidden" name="ids" value={m.id} /><button className="button-link button-link-delete">Delete permanently</button></form>
                <button form="media-form" className="button button-primary">Update</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
