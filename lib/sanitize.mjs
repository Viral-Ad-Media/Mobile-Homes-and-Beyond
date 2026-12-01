// Shared HTML sanitiser for post bodies: used by the WordPress importer and
// by the admin editor when an article is saved.
import sanitizeHtml from "sanitize-html";

export const AFFILIATE_HOSTS = /^https?:\/\/([a-z0-9-]+\.)*(amzn\.to|amazon\.[a-z.]+|a\.co|shareasale\.com|awin1\.com|clickbank\.net|hop\.clickbank\.net)\b/i;

export const sanitizeOptions = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat([
    "img", "figure", "figcaption", "iframe", "h1", "h2", "span", "del", "ins", "sup", "sub", "video", "source",
  ]),
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "width", "height", "title", "loading"],
    iframe: ["src", "width", "height", "allow", "allowfullscreen", "title"],
    video: ["src", "controls", "width", "height", "poster"],
    source: ["src", "type"],
    "*": ["class", "id"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan"],
  },
  allowedIframeHostnames: ["www.youtube.com", "youtube.com", "www.youtube-nocookie.com", "player.vimeo.com"],
  transformTags: {
    a: (tagName, attribs) => {
      const href = attribs.href || "";
      const external = /^https?:\/\//.test(href) && !/^https?:\/\/(www\.)?mobilehomesandbeyond\.com/i.test(href);
      if (!external) return { tagName: "a", attribs };
      // Affiliate links (and any the author marks sponsored) are nofollow sponsored.
      // Other external links stay DoFollow, which Rank Math rewards for citing sources.
      const given = (attribs.rel || "").toLowerCase();
      const sponsored = AFFILIATE_HOSTS.test(href) || /\b(sponsored|nofollow)\b/.test(given);
      return {
        tagName: "a",
        attribs: { ...attribs, rel: sponsored ? "nofollow sponsored noopener" : "noopener", target: "_blank" },
      };
    },
    img: (tagName, attribs) => ({ tagName: "img", attribs: { ...attribs, loading: "lazy" } }),
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
};

/** @param {string} html */
export function sanitizeBody(html) {
  return sanitizeHtml(html, sanitizeOptions);
}

/** Plain text: strip all tags and decode entities. @param {string} s */
export function plainText(s) {
  return sanitizeHtml(s || "", { allowedTags: [], allowedAttributes: {} })
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|lt|gt|quot|apos|#039|nbsp);/g, (_, e) =>
      ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", "#039": "'", nbsp: " " })[e])
    .trim();
}
