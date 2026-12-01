import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/admin/caps";

/**
 * Local development fallback when BLOB_READ_WRITE_TOKEN is not set: saves the
 * file under public/uploads/YYYY/MM/. Hosted serverless filesystems are
 * read-only, so production uploads need Vercel Blob (see /api/admin/upload).
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "upload_files")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  if (process.env.VERCEL) return NextResponse.json({ error: "Connect Vercel Blob storage to upload files." }, { status: 400 });
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  if (!/^(image|video)\/|^application\/pdf$/.test(file.type)) return NextResponse.json({ error: "File type not allowed" }, { status: 400 });
  const now = new Date();
  const dir = path.join(process.cwd(), "public", "uploads", String(now.getFullYear()), String(now.getMonth() + 1).padStart(2, "0"));
  await fs.mkdir(dir, { recursive: true });
  const base = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+/, "") || "file";
  const ext = path.extname(base);
  let name = base;
  for (let i = 1; await fs.stat(path.join(dir, name)).then(() => true, () => false); i++) name = `${path.basename(base, ext)}-${i}${ext}`;
  await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: "/" + path.relative(path.join(process.cwd(), "public"), path.join(dir, name)).split(path.sep).join("/") });
}
