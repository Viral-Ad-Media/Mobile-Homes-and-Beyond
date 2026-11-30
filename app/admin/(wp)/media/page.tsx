import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { listMedia } from "@/lib/admin/queries";
import MediaLibrary from "../../_components/MediaLibrary";

export const metadata = { title: "Media Library" };

export default async function Media({ searchParams }: { searchParams: Promise<{ s?: string; mode?: string; type?: string }> }) {
  await requireUser("upload_files");
  const sp = await searchParams;
  let rows = await listMedia(sp.s);
  if (sp.type === "image") rows = rows.filter((m) => m.mime.startsWith("image/"));
  else if (sp.type === "video") rows = rows.filter((m) => m.mime.startsWith("video/"));
  else if (sp.type === "other") rows = rows.filter((m) => !m.mime.startsWith("image/") && !m.mime.startsWith("video/"));
  return (
    <div className="wrap">
      <h1 className="wp-heading">Media Library</h1>
      <Link href="/admin/media/new/" className="page-title-action">Add New Media File</Link>
      <hr className="wp-header-end" />
      <MediaLibrary
        mode={sp.mode === "list" ? "list" : "grid"}
        search={sp.s ?? ""}
        type={sp.type ?? ""}
        items={rows.map((m) => ({ id: m.id, url: m.url, filename: m.filename, mime: m.mime, title: m.title, alt: m.alt, size: m.size, width: m.width, height: m.height, uploadedAt: m.uploadedAt.toISOString() }))}
      />
    </div>
  );
}
