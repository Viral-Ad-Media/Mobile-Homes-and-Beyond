// HTML for the editor's content blocks. The markup is a contract with the
// public post page (app/blog.css styles .mhb-product; app/blocks.css styles the rest).

export type ProductBlock = {
  name: string; url: string; image: string; imageAlt?: string; price: string; rating: string; badge: string;
  description: string; pros: string; buttonText: string; layout: "horizontal" | "card" | "compact" | string;
  accent: "" | "yellow" | "dark" | string; featured: boolean;
};

export const emptyProduct: ProductBlock = {
  name: "", url: "", image: "", imageAlt: "", price: "", rating: "", badge: "", description: "", pros: "",
  buttonText: "Check price on Amazon", layout: "horizontal", accent: "", featured: false,
};

export const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const LINK = 'target="_blank" rel="nofollow sponsored noopener"';

export function productHtml(p: ProductBlock): string {
  const cls = ["mhb-product", `mhb-product--${p.layout || "horizontal"}`];
  if (p.accent) cls.push(`mhb-product--accent-${p.accent}`);
  if (p.featured) cls.push("mhb-product--featured");
  const url = esc(p.url);
  const pros = p.pros.split("\n").map((l) => l.trim()).filter(Boolean);
  const rating = p.rating && !Number.isNaN(Number(p.rating)) ? Math.max(0, Math.min(5, Number(p.rating))).toFixed(1) : "";
  return [
    `<div class="${cls.join(" ")}">`,
    p.image ? `<a class="mhb-product__media" href="${url}" ${LINK}><img src="${esc(p.image)}" alt="${esc(p.imageAlt || p.name)}" /></a>` : "",
    `<div class="mhb-product__body">`,
    p.badge ? `<span class="mhb-product__badge">${esc(p.badge)}</span>` : "",
    `<h4 class="mhb-product__title"><a href="${url}" ${LINK}>${esc(p.name || "Product")}</a></h4>`,
    rating ? `<span class="mhb-product__rating">${rating}</span>` : "",
    p.description ? `<p class="mhb-product__desc">${esc(p.description)}</p>` : "",
    pros.length ? `<ul class="mhb-product__pros">${pros.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : "",
    p.price ? `<span class="mhb-product__price">${esc(p.price)}</span>` : "",
    `<a class="mhb-product__btn" href="${url}" ${LINK}>${esc(p.buttonText || "Check price")}</a>`,
    `</div></div>`,
  ].join("");
}

/** Read a product box back from the editor DOM so it can be edited again. */
export function parseProduct(el: Element): ProductBlock {
  const q = (s: string) => el.querySelector(s);
  const cls = el.className;
  return {
    name: q(".mhb-product__title")?.textContent?.trim() ?? "",
    url: q(".mhb-product__btn")?.getAttribute("href") ?? q("a")?.getAttribute("href") ?? "",
    image: q(".mhb-product__media img")?.getAttribute("src") ?? "",
    imageAlt: q(".mhb-product__media img")?.getAttribute("alt") ?? "",
    price: q(".mhb-product__price")?.textContent?.trim() ?? "",
    rating: q(".mhb-product__rating")?.textContent?.trim() ?? "",
    badge: q(".mhb-product__badge")?.textContent?.trim() ?? "",
    description: q(".mhb-product__desc")?.textContent?.trim() ?? "",
    pros: Array.from(el.querySelectorAll(".mhb-product__pros li")).map((li) => li.textContent?.trim()).join("\n"),
    buttonText: q(".mhb-product__btn")?.textContent?.trim() ?? "",
    layout: cls.match(/mhb-product--(horizontal|card|compact)/)?.[1] ?? "horizontal",
    accent: cls.match(/mhb-product--accent-(yellow|dark)/)?.[1] ?? "",
    featured: /mhb-product--featured/.test(cls),
  };
}

export function galleryHtml(images: { url: string; alt: string; caption?: string }[], cols: number): string {
  return `<div class="mhb-gallery mhb-gallery--cols-${cols}">${images
    .map((i) => `<figure><img src="${esc(i.url)}" alt="${esc(i.alt)}" />${i.caption ? `<figcaption>${esc(i.caption)}</figcaption>` : ""}</figure>`)
    .join("")}</div><p><br></p>`;
}

export function columnsHtml(n: 2 | 3): string {
  return `<div class="mhb-columns mhb-columns--${n}">${Array.from({ length: n }, (_, i) => `<div class="mhb-column"><p>Column ${i + 1} text…</p></div>`).join("")}</div><p><br></p>`;
}

export function buttonsHtml(buttons: { text: string; url: string; style: "primary" | "outline" | "yellow"; sponsored?: boolean }[], center: boolean): string {
  return `<p class="mhb-buttons${center ? " mhb-buttons--center" : ""}">${buttons
    .filter((b) => b.text && b.url)
    .map((b) => `<a class="mhb-btn mhb-btn--${b.style}" href="${esc(b.url)}"${b.sponsored ? ` ${LINK}` : ""}>${esc(b.text)}</a>`)
    .join(" ")}</p><p><br></p>`;
}

/** Headings the post page turns into its table of contents. */
export function tocHeadings(html: string) {
  return [...html.matchAll(/<h([23])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => ({ level: Number(m[1]), text: m[2].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").trim() })).filter((h) => h.text);
}
