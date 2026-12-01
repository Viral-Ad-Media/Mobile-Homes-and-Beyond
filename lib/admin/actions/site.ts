"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import type { MenuItem, Widget } from "@/lib/content";
import { plainText, sanitizeBody } from "@/lib/sanitize.mjs";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const go = (p: string, m: string) => redirect(`${p}${p.includes("?") ? "&" : "?"}message=${encodeURIComponent(m)}`);

async function setOption(key: string, value: unknown) {
  await db().insert(schema.options).values({ key, value }).onConflictDoUpdate({ target: schema.options.key, set: { value } });
}

export async function saveGeneralSettings(form: FormData) {
  await requireUser("manage_options");
  await setOption("settings:general", {
    name: plainText(str(form, "name")) || "Mobile Homes and Beyond",
    tagline: plainText(str(form, "tagline")),
    postsPerPage: Math.max(1, Math.min(100, Number(str(form, "postsPerPage")) || 12)),
    discourageSearch: form.get("discourageSearch") === "on",
  });
  revalidatePath("/", "layout");
  const tab = str(form, "tab") === "reading" ? "reading/" : "";
  go(`/admin/settings/${tab}`, "Settings saved.");
}

export async function saveSeoSettings(form: FormData) {
  await requireUser("manage_options");
  await setOption("settings:seo", {
    separator: str(form, "separator") || "|",
    defaultImage: str(form, "defaultImage"),
    publisher: plainText(str(form, "publisher")),
    publisherLogo: str(form, "publisherLogo"),
    minScore: Math.max(0, Math.min(100, Number(str(form, "minScore")) || 80)),
  });
  revalidatePath("/", "layout");
  go("/admin/seo/settings/", "Settings saved.");
}

function cleanMenu(items: MenuItem[], depth = 0): MenuItem[] {
  return (Array.isArray(items) ? items : [])
    .map((i) => ({
      label: plainText(String(i.label ?? "")).slice(0, 80),
      href: /^(\/|https?:\/\/|#|mailto:)/.test(String(i.href ?? "")) ? String(i.href) : "/",
      ...(depth === 0 && i.children?.length ? { children: cleanMenu(i.children, 1) } : {}),
    }))
    .filter((i) => i.label);
}

export async function saveMenu(location: "primary" | "footer", items: MenuItem[]) {
  await requireUser("edit_theme_options");
  await setOption(`menu:${location}`, { items: cleanMenu(items) });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function saveWidgets(area: "footer", items: Widget[]) {
  await requireUser("edit_theme_options");
  const clean: Widget[] = (Array.isArray(items) ? items : []).slice(0, 6).map((w): Widget => {
    const title = plainText(String(w.title ?? ""));
    switch (w.type) {
      case "about": return { type: "about", title, text: plainText(w.text ?? ""), disclosure: plainText(w.disclosure ?? "") };
      case "categories": return { type: "categories", title };
      case "recent": return { type: "recent", title, count: Math.max(1, Math.min(20, Number(w.count) || 5)) };
      case "menu": return { type: "menu", title };
      default: return { type: "html", title, html: sanitizeBody(String((w as { html?: string }).html ?? "")) };
    }
  });
  await setOption(`widgets:${area}`, { items: clean });
  revalidatePath("/", "layout");
  return { ok: true };
}

const normPath = (p: string) => {
  let s = p.trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) {
    try { s = new URL(s).pathname; } catch { return ""; }
  }
  if (!s.startsWith("/")) s = "/" + s;
  if (!s.endsWith("/") && !/\.[a-z0-9]+$/i.test(s)) s += "/";
  return s.toLowerCase();
};

export async function saveRedirect(form: FormData) {
  await requireUser("manage_options");
  const id = Number(form.get("id")) || null;
  const source = normPath(str(form, "source"));
  let destination = str(form, "destination");
  const code = [301, 302, 307, 410].includes(Number(str(form, "code"))) ? Number(str(form, "code")) : 301;
  if (!source || source === "/" || source.startsWith("/admin") || source.startsWith("/api")) go("/admin/redirects/", "Enter a valid source URL (not the home page or /admin).");
  if (code !== 410) {
    if (!/^https?:\/\//i.test(destination)) destination = normPath(destination);
    if (!destination) go("/admin/redirects/", "Enter a destination URL.");
    if (destination === source) go("/admin/redirects/", "Source and destination are the same.");
  } else destination = "";
  if (id) {
    const [old] = await db().select({ source: schema.redirects.source }).from(schema.redirects).where(eq(schema.redirects.id, id));
    if (old) revalidatePath(old.source);
    await db().update(schema.redirects).set({ source, destination, code }).where(eq(schema.redirects.id, id));
  }
  else {
    const exists = await db().select({ id: schema.redirects.id }).from(schema.redirects).where(eq(schema.redirects.source, source));
    if (exists.length) go("/admin/redirects/", `A redirect from ${source} already exists.`);
    await db().insert(schema.redirects).values({ source, destination, code });
  }
  revalidatePath(source);
  go("/admin/redirects/", id ? "Redirect updated." : "Redirect added.");
}

export async function deleteRedirects(form: FormData) {
  await requireUser("manage_options");
  const ids = form.getAll("ids").map(Number).filter(Boolean);
  for (const id of ids) {
    const [r] = await db().delete(schema.redirects).where(eq(schema.redirects.id, id)).returning({ source: schema.redirects.source });
    if (r) revalidatePath(r.source);
  }
  go("/admin/redirects/", `${ids.length} redirect${ids.length === 1 ? "" : "s"} deleted.`);
}
