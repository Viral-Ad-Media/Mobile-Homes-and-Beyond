// WordPress-style roles and capabilities. Usable on client and server.
import type { Role } from "@/lib/db/schema";

export type Cap =
  | "read"
  | "edit_posts" // create/edit own posts
  | "publish_posts"
  | "edit_others_posts"
  | "edit_pages"
  | "upload_files"
  | "manage_categories"
  | "manage_products"
  | "edit_theme_options" // menus, widgets
  | "manage_options" // settings, redirects, SEO settings
  | "list_users"
  | "edit_users"
  | "import"
  | "export";

const CAPS: Record<Role, Cap[]> = {
  administrator: [
    "read", "edit_posts", "publish_posts", "edit_others_posts", "edit_pages", "upload_files", "manage_categories",
    "manage_products", "edit_theme_options", "manage_options", "list_users", "edit_users", "import", "export",
  ],
  editor: ["read", "edit_posts", "publish_posts", "edit_others_posts", "edit_pages", "upload_files", "manage_categories", "manage_products", "export"],
  author: ["read", "edit_posts", "publish_posts", "upload_files"],
  contributor: ["read", "edit_posts"],
  subscriber: ["read"],
};

export const ROLE_LABELS: Record<Role, string> = {
  administrator: "Administrator",
  editor: "Editor",
  author: "Author",
  contributor: "Contributor",
  subscriber: "Subscriber",
};

export function can(role: Role | undefined | null, cap: Cap): boolean {
  return Boolean(role && CAPS[role]?.includes(cap));
}

/** Can this user edit this particular entry? */
export function canEditEntry(role: Role, userId: string, entry: { type: string; authorId?: string | null }) {
  if (entry.type === "page") return can(role, "edit_pages");
  if (can(role, "edit_others_posts")) return true;
  return can(role, "edit_posts") && entry.authorId === userId;
}
