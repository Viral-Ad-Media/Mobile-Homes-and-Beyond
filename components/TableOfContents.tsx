"use client";
import { useEffect, useState } from "react";
import type { TocItem } from "@/lib/enhance";

/**
 * "In this guide" list. Rendered twice by the post page: a collapsible box above the
 * article on small screens and a sticky sidebar on wide screens (CSS picks one).
 */
export default function TableOfContents({ items, variant }: { items: TocItem[]; variant: "inline" | "sidebar" }) {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    if (variant !== "sidebar") return;
    const headings = items
      .map((i) => document.getElementById(i.id))
      .filter((el): el is HTMLElement => !!el);
    if (!headings.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-90px 0px -65% 0px" },
    );
    headings.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [items, variant]);

  const list = (
    <ol className="toc-list">
      {items.map((i) => (
        <li key={i.id} className={`toc-l${i.level}${active === i.id ? " is-active" : ""}`}>
          <a href={`#${i.id}`}>{i.text}</a>
        </li>
      ))}
    </ol>
  );

  if (variant === "inline") {
    return (
      <details className="toc toc--inline">
        <summary>
          <span>In this guide</span>
          <span className="toc-count">{items.length} sections</span>
        </summary>
        <nav aria-label="Table of contents">{list}</nav>
      </details>
    );
  }
  return (
    <nav className="toc toc--sidebar" aria-label="Table of contents">
      <p className="toc-title">In this guide</p>
      {list}
    </nav>
  );
}
