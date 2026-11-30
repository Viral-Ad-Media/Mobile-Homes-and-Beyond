/**
 * Render-time touches on a post body (stored HTML is never changed):
 * - gives every h2/h3 a stable id and returns them as a table of contents
 * - turns `<span class="mhb-product__rating">4.5</span>` into a star row
 * - wraps tables so they scroll sideways on phones instead of breaking layout
 */

export type TocItem = { id: string; text: string; level: 2 | 3 };

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8217;|&rsquo;|&#039;|&apos;/g, "’")
    .replace(/&#8220;|&#8221;|&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/\s+/g, " ")
    .trim();

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "section";

function addHeadingIds(html: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  const used = new Set<string>();
  const out = html.replace(/<h([23])([^>]*)>([\s\S]*?)<\/h\1>/gi, (whole, lvl: string, attrs: string, inner: string) => {
    const text = decode(inner);
    if (!text) return whole;
    // Imported WordPress posts sometimes open with a whole sentence as an h2.
    // Keep it out of the TOC and style it as an intro line instead.
    if (text.length > 110) {
      if (lvl !== "2") return whole;
      const cls = /\sclass="([^"]*)"/.exec(attrs)?.[1];
      const rest = attrs.replace(/\sclass="[^"]*"/, "");
      return `<h2${rest} class="is-lede${cls ? " " + cls : ""}">${inner}</h2>`;
    }
    const existing = /\sid="([^"]+)"/.exec(attrs)?.[1];
    let id = existing || slugify(text);
    if (!existing) {
      let n = 2;
      const base = id;
      while (used.has(id)) id = `${base}-${n++}`;
    }
    used.add(id);
    toc.push({ id, text, level: Number(lvl) as 2 | 3 });
    return existing ? whole : `<h${lvl}${attrs} id="${id}">${inner}</h${lvl}>`;
  });
  return { html: out, toc };
}

function starRatings(html: string): string {
  return html.replace(
    /<span class="mhb-product__rating">\s*([\d.]+)\s*(?:\/\s*5)?\s*<\/span>/g,
    (whole, raw: string) => {
      const value = Math.max(0, Math.min(5, parseFloat(raw)));
      if (Number.isNaN(value)) return whole;
      const pct = (value / 5) * 100;
      return (
        `<span class="mhb-product__rating" role="img" aria-label="Rated ${value} out of 5">` +
        `<span class="mhb-stars" aria-hidden="true"><span class="mhb-stars__fill" style="width:${pct}%"></span></span>` +
        `<span class="mhb-product__rating-num">${value.toFixed(1)}</span></span>`
      );
    },
  );
}

function wrapTables(html: string): string {
  return html.replace(/<table([\s\S]*?)<\/table>/gi, (t) => `<div class="table-scroll">${t}</div>`);
}

/** Some imported posts repeat the post title as their first h2; the page header already shows it. */
function dropRepeatedTitle(html: string, title?: string): string {
  if (!title) return html;
  const m = /^\s*<h2[^>]*>([\s\S]*?)<\/h2>/i.exec(html);
  if (!m) return html;
  const norm = (s: string) => decode(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const a = norm(m[1]);
  const b = norm(title);
  return a && b && (a.startsWith(b) || b.startsWith(a)) ? html.slice(m[0].length) : html;
}

export function enhanceBody(html: string, title?: string): { html: string; toc: TocItem[] } {
  const { html: withIds, toc } = addHeadingIds(dropRepeatedTitle(html, title));
  return { html: wrapTables(starRatings(withIds)), toc };
}

export function readingMinutes(html: string): number {
  const words = html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / 230));
}
