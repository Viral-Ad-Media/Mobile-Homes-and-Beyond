"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { can } from "@/lib/admin/caps";
import type { Role } from "@/lib/db/schema";
import { Icons } from "./icons";

type Item = { label: string; href: string; icon: keyof typeof Icons; cap?: Parameters<typeof can>[1]; match?: RegExp; count?: number; sub?: { label: string; href: string; cap?: Parameters<typeof can>[1]; exact?: boolean }[] };

export default function AdminShell({
  user, siteName, pending, children,
}: { user: { name: string; role: Role }; siteName: string; pending: number; children: React.ReactNode }) {
  const path = usePathname() ?? "";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  const menu: (Item | "sep")[] = [
    { label: "Dashboard", href: "/admin/", icon: "dashboard", match: /^\/admin\/?$/, sub: [{ label: "Home", href: "/admin/", exact: true }] },
    "sep",
    {
      label: "Posts", href: "/admin/posts/", icon: "posts", cap: "edit_posts", count: pending,
      match: /^\/admin\/(posts|categories|tags)|^\/admin\/post\/(new\/?(\?type=post)?$|\d+)/,
      sub: [
        { label: "All Posts", href: "/admin/posts/" },
        { label: "Add New Post", href: "/admin/post/new/?type=post" },
        { label: "Categories", href: "/admin/categories/", cap: "manage_categories" },
        { label: "Tags", href: "/admin/tags/", cap: "manage_categories" },
      ],
    },
    { label: "Media", href: "/admin/media/", icon: "media", cap: "upload_files", match: /^\/admin\/media/, sub: [{ label: "Library", href: "/admin/media/", exact: true }, { label: "Add New Media File", href: "/admin/media/new/" }] },
    { label: "Pages", href: "/admin/pages/", icon: "pages", cap: "edit_pages", match: /^\/admin\/pages/, sub: [{ label: "All Pages", href: "/admin/pages/" }, { label: "Add New Page", href: "/admin/post/new/?type=page" }] },
    { label: "Products", href: "/admin/products/", icon: "products", cap: "manage_products", match: /^\/admin\/products/, sub: [{ label: "All Products", href: "/admin/products/", exact: true }, { label: "Add New Product", href: "/admin/products/new/" }] },
    "sep",
    { label: "Appearance", href: "/admin/menus/", icon: "appearance", cap: "edit_theme_options", match: /^\/admin\/(menus|widgets)/, sub: [{ label: "Menus", href: "/admin/menus/" }, { label: "Widgets", href: "/admin/widgets/" }] },
    {
      label: "Users", href: can(user.role, "list_users") ? "/admin/users/" : "/admin/profile/", icon: "users", match: /^\/admin\/(users|profile)/,
      sub: [{ label: "All Users", href: "/admin/users/", cap: "list_users", exact: true }, { label: "Add New User", href: "/admin/users/new/", cap: "edit_users" }, { label: "Profile", href: "/admin/profile/" }],
    },
    { label: "Tools", href: "/admin/import/", icon: "tools", cap: "export", match: /^\/admin\/(import|export)/, sub: [{ label: "Import", href: "/admin/import/", cap: "import" }, { label: "Export", href: "/admin/export/", cap: "export" }] },
    { label: "Settings", href: "/admin/settings/", icon: "settings", cap: "manage_options", match: /^\/admin\/settings/, sub: [{ label: "General", href: "/admin/settings/" }, { label: "Reading", href: "/admin/settings/reading/" }] },
    {
      label: "Rank Math SEO", href: "/admin/seo/", icon: "seo", cap: "edit_posts", match: /^\/admin\/(seo|redirects)/,
      sub: [{ label: "SEO Analyzer", href: "/admin/seo/", exact: true }, { label: "Redirections", href: "/admin/redirects/", cap: "manage_options" }, { label: "Titles & Meta", href: "/admin/seo/settings/", cap: "manage_options" }],
    },
  ];
  const fullPath = path + (typeof window !== "undefined" ? window.location.search : "");
  const isCurrent = (i: Item) => (i.match ? i.match.test(fullPath) || i.match.test(path) : path.startsWith(i.href));

  return (
    <div className={`wpadmin${open ? " menu-open" : ""}`}>
      <div className="wp-adminbar" role="navigation" aria-label="Toolbar">
        <button className="ab-menu-toggle" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
          <span style={{ width: 20, height: 20, display: "inline-flex" }}>{Icons.menu}</span>
        </button>
        <span className="ab-drop">
          <Link href="/" className="ab-site">
            <span style={{ width: 20, height: 20, display: "inline-flex" }}>{Icons.house}</span>
            <span className="ab-label">{siteName}</span>
          </Link>
          <span className="ab-sub"><Link href="/" target="_blank">Visit Site</Link></span>
        </span>
        {can(user.role, "edit_posts") && (
          <span className="ab-drop">
            <Link href="/admin/post/new/?type=post">
              <span style={{ width: 16, height: 16, display: "inline-flex" }}>{Icons.plus}</span>
              <span className="ab-label">New</span>
            </Link>
            <span className="ab-sub">
              <Link href="/admin/post/new/?type=post">Post</Link>
              {can(user.role, "upload_files") && <Link href="/admin/media/new/">Media</Link>}
              {can(user.role, "edit_pages") && <Link href="/admin/post/new/?type=page">Page</Link>}
              {can(user.role, "manage_products") && <Link href="/admin/products/new/">Product</Link>}
              {can(user.role, "edit_users") && <Link href="/admin/users/new/">User</Link>}
            </span>
          </span>
        )}
        <span className="ab-drop ab-right">
          <Link href="/admin/profile/">
            <span className="ab-label">Howdy, {user.name}</span>
            <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
          </Link>
          <span className="ab-sub">
            <Link href="/admin/profile/">Edit Profile</Link>
            <button onClick={async () => { await authClient.signOut(); router.push("/admin/login/?loggedout=1"); router.refresh(); }}>Log Out</button>
          </span>
        </span>
      </div>
      <nav className="wp-menu" aria-label="Main menu">
        <ul>
          {menu.map((m, i) => {
            if (m === "sep") return <li key={i} className="menu-sep" aria-hidden="true" />;
            if (m.cap && !can(user.role, m.cap)) return null;
            const cur = isCurrent(m);
            const subs = (m.sub ?? []).filter((s) => !s.cap || can(user.role, s.cap));
            return (
              <li key={m.label} className={cur ? "current" : undefined}>
                <Link href={m.href} aria-current={cur ? "page" : undefined}>
                  {Icons[m.icon]}
                  <span>{m.label}{m.count ? <span className="count">{m.count}</span> : null}</span>
                </Link>
                {subs.length > 0 && (
                  <ul className="submenu">
                    {subs.map((s) => {
                      const sp = s.href.split("?")[0];
                      const active = s.exact ? path === sp : s.href.includes("?") ? fullPath === s.href : path === sp || (path.startsWith(sp) && sp !== "/admin/");
                      return <li key={s.href}><Link href={s.href} className={active ? "current" : undefined}>{s.label}</Link></li>;
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="wp-body" id="wpbody">
        <Suspense>
          <Flash />
        </Suspense>
        {children}
      </div>
    </div>
  );
}

/** Shows ?message=… as a dismissible WordPress notice. */
function Flash() {
  const params = useSearchParams();
  const path = usePathname() ?? "";
  // The editor shows its own save notice.
  const msg = /^\/admin\/post\/\d+\/?$/.test(path) ? null : params.get("message");
  const denied = params.get("denied");
  const [hidden, setHidden] = useState<string | null>(null);
  const text = denied ? "Sorry, you are not allowed to access that page." : msg;
  if (!text || hidden === text) return null;
  const bad = denied || /fail|error|can't|cannot|not allowed|already|invalid|required|must|enter|select|choose/i.test(text);
  return (
    <div className={`notice ${bad ? "notice-error" : "notice-success"}`} role="status" style={{ marginTop: 16 }}>
      <p>{text}</p>
      <button className="notice-dismiss" onClick={() => setHidden(text)} aria-label="Dismiss this notice">✕</button>
    </div>
  );
}
