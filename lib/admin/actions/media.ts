"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { plainText } from "@/lib/sanitize.mjs";

export async function blobEnabled() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** Record an uploaded file (after the browser uploaded it to storage). */
export async function registerMedia(m: {
  url: string; filename: string; mime: string; size: number; width?: number | null; height?: number | null; alt?: string; title?: string;
}) {
  const user = await requireUser("upload_files");
  if (!/^(https:\/\/[a-z0-9.-]+\.blob\.vercel-storage\.com\/|\/uploads\/)/i.test(m.url)) throw new Error("Unexpected file location");
  const [row] = await db()
    .insert(schema.media)
    .values({
      url: m.url, filename: plainText(m.filename).slice(0, 200), mime: m.mime, size: m.size,
      width: m.width ?? null, height: m.height ?? null, alt: plainText(m.alt ?? ""),
      title: plainText(m.title ?? m.filename.replace(/\.\w+$/, "").replace(/[-_]+/g, " ")), authorId: user.id,
    })
    .onConflictDoNothing()
    .returning();
  revalidatePath("/admin/media/");
  return row;
}

export async function updateMedia(form: FormData) {
  await requireUser("upload_files");
  const id = Number(form.get("id"));
  const s = (k: string) => plainText(String(form.get(k) ?? ""));
  await db().update(schema.media).set({ alt: s("alt"), title: s("title"), caption: s("caption") }).where(eq(schema.media.id, id));
  revalidatePath("/admin/media/");
  redirect(`/admin/media/${id}/?message=Media+file+updated.`);
}

export async function deleteMedia(form: FormData) {
  await requireUser("upload_files");
  const ids = form.getAll("ids").map(Number).filter(Boolean);
  if (ids.length) {
    const rows = await db().select().from(schema.media).where(inArray(schema.media.id, ids));
    const blobs = rows.filter((r) => r.url.includes(".blob.vercel-storage.com/")).map((r) => r.url);
    if (blobs.length && process.env.BLOB_READ_WRITE_TOKEN) {
      const { del } = await import("@vercel/blob");
      await del(blobs).catch(() => {});
    }
    await db().delete(schema.media).where(inArray(schema.media.id, ids));
  }
  revalidatePath("/admin/media/");
  redirect(`/admin/media/?message=${encodeURIComponent(`${ids.length} media file${ids.length === 1 ? "" : "s"} deleted.`)}`);
}

/** For the editor's media modal. */
export async function getMediaLibrary() {
  await requireUser("edit_posts");
  const { listMedia } = await import("@/lib/admin/queries");
  const rows = await listMedia();
  return rows.map((m) => ({ ...m, uploadedAt: m.uploadedAt.toISOString() }));
}

export async function saveMediaMeta(id: number, meta: { alt: string; title: string; caption: string }) {
  await requireUser("upload_files");
  await db().update(schema.media).set({ alt: plainText(meta.alt), title: plainText(meta.title), caption: plainText(meta.caption) }).where(eq(schema.media.id, id));
  return { ok: true };
}
