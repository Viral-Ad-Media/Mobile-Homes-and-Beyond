import { requireUser } from "@/lib/auth";
import { blobEnabled } from "@/lib/admin/actions/media";
import NewMedia from "../../../_components/NewMedia";

export const metadata = { title: "Upload New Media" };

export default async function Page() {
  await requireUser("upload_files");
  const blob = await blobEnabled();
  return (
    <div className="wrap">
      <h1>Upload New Media</h1>
      <NewMedia blob={blob} />
      {!blob && (
        <p className="description" style={{ marginTop: 12 }}>
          Uploads are stored on this server for now. Add a Vercel Blob store (BLOB_READ_WRITE_TOKEN) to keep files permanently and upload files larger than 4 MB.
        </p>
      )}
    </div>
  );
}
