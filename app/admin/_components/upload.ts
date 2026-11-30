"use client";
import { upload } from "@vercel/blob/client";
import { registerMedia } from "@/lib/admin/actions/media";

export type Uploaded = Awaited<ReturnType<typeof registerMedia>>;

function dims(file: Blob): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/")) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { resolve({ width: img.naturalWidth, height: img.naturalHeight }); URL.revokeObjectURL(img.src); };
    img.onerror = () => resolve(null);
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Uploads a file straight from the browser to Vercel Blob (large files go in
 * parts, so there is no 4.5 MB limit), then records it in the media library.
 * Without Blob storage (local development) it posts to /api/admin/upload-local.
 */
export async function uploadFile(file: File, blob: boolean, onProgress?: (pct: number) => void) {
  const now = new Date();
  const safe = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-");
  let url: string;
  if (blob) {
    const res = await upload(`uploads/${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}/${safe}`, file, {
      access: "public",
      handleUploadUrl: "/api/admin/upload",
      multipart: file.size > 4 * 1024 * 1024,
      onUploadProgress: (p) => onProgress?.(Math.round(p.percentage)),
    });
    url = res.url;
  } else {
    const fd = new FormData();
    fd.set("file", file);
    const res = await fetch("/api/admin/upload-local", { method: "POST", body: fd });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || "Upload failed");
    url = json.url;
    onProgress?.(100);
  }
  const d = await dims(file);
  return registerMedia({ url, filename: file.name, mime: file.type || "application/octet-stream", size: file.size, width: d?.width, height: d?.height });
}
