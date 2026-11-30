import Link from "next/link";
import Logo from "./Logo";
import { getCategories, getMenu, getPosts, getSettings, getWidgets, type Widget } from "@/lib/content";

/** Footer columns come from Appearance → Widgets in /admin (defaults match the original site). */
export default async function Footer() {
  const [widgets, settings] = await Promise.all([getWidgets("footer"), getSettings()]);
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        {widgets.map((w, i) => (
          <div key={i}>
            <FooterWidget widget={w} />
          </div>
        ))}
      </div>
      <div className="footer-bottom">
        <div className="container">
          © {new Date().getFullYear()} {settings.name}. All rights reserved.
        </div>
      </div>
    </footer>
  );
}

async function FooterWidget({ widget: w }: { widget: Widget }) {
  switch (w.type) {
    case "about":
      return (
        <>
          <Logo />
          {w.title && <h3>{w.title}</h3>}
          <p>{w.text}</p>
          {w.disclosure && <p className="disclosure">{w.disclosure}</p>}
        </>
      );
    case "categories": {
      const categories = await getCategories();
      return (
        <>
          {w.title && <h3>{w.title}</h3>}
          <ul>
            {categories.map((c) => (
              <li key={c.slug}><Link href={`/${c.slug}/`}>{c.name}</Link></li>
            ))}
          </ul>
        </>
      );
    }
    case "recent": {
      const posts = await getPosts();
      return (
        <>
          {w.title && <h3>{w.title}</h3>}
          <ul>
            {posts.slice(0, w.count || 5).map((p) => (
              <li key={p.slug}><Link href={`/${p.slug}/`}>{p.title}</Link></li>
            ))}
          </ul>
        </>
      );
    }
    case "menu": {
      const items = await getMenu("footer");
      return (
        <>
          {w.title && <h3>{w.title}</h3>}
          <ul>
            {items.map((m) => (
              <li key={m.href + m.label}><Link href={m.href}>{m.label}</Link></li>
            ))}
          </ul>
        </>
      );
    }
    case "html":
      return (
        <>
          {w.title && <h3>{w.title}</h3>}
          {/* sanitised when saved in /admin */}
          <div dangerouslySetInnerHTML={{ __html: w.html }} />
        </>
      );
  }
}
