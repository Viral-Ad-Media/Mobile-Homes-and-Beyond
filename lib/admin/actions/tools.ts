"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { importData } from "@/lib/admin/transfer";
import { clearRedirectCache } from "@/lib/redirects";

export async function importFile(form: FormData) {
  const user = await requireUser("import");
  const file = form.get("file");
  const mode = form.get("mode") === "overwrite" ? "overwrite" : "skip";
  let msg: string;
  try {
    if (!(file instanceof File) || !file.size) throw new Error("Choose a file to import.");
    const r = await importData(await file.text(), mode, user.id);
    msg = `Import finished: ${r.added} added, ${r.updated} updated, ${r.skipped} skipped (already exist), ${r.categories} new categories, ${r.tags} new tags.`;
  } catch (e) {
    msg = `Import failed: ${(e as Error).message}`;
  }
  clearRedirectCache();
  revalidatePath("/", "layout");
  redirect(`/admin/import/?message=${encodeURIComponent(msg)}`);
}
