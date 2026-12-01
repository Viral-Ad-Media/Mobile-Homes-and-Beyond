/**
 * Rank Math-style SEO analysis.
 *
 * Our own implementation of the checks Rank Math runs in the WordPress editor,
 * plus the extra content rules from the site's n8n "Validate Rank Math Content
 * Requirements" and keyword-density workflow steps. Pure TypeScript with no
 * DOM or Node APIs, so the editor (live), the server (on save) and the audit
 * script all use the same code.
 *
 * Score = points earned / points available x 100. Tests that do not apply
 * (e.g. secondary keyword when only one keyword is set) are left out.
 * Bands: 81-100 good (green), 51-80 ok (orange), 0-50 poor (red).
 */

export type SeoInput = {
  title: string;
  slug: string;
  html: string;
  /** Rank Math style: comma-separated, first is the primary keyword. */
  focusKeyword: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  excerpt?: string | null;
  featuredImage?: string | null;
  featuredImageAlt?: string | null;
  siteName?: string;
  siteDomain?: string;
  /** Primary keywords already used by other entries (lower-case). */
  otherKeywords?: string[];
};

export type SeoGroup = "basic" | "additional" | "title" | "readability";
export type SeoTest = {
  id: string;
  group: SeoGroup;
  weight: number;
  earned: number;
  pass: boolean;
  /** partial credit: earned between 0 and weight */
  partial: boolean;
  message: string;
};

export type SeoResult = {
  score: number;
  band: "good" | "ok" | "poor" | "none";
  tests: SeoTest[];
  stats: {
    words: number;
    density: number;
    keywordCount: number;
    secondaryDensity: number;
    internalLinks: number;
    externalLinks: number;
    dofollowExternal: number;
    images: number;
    longestParagraph: number;
    seoTitle: string;
    seoDescription: string;
  };
};

export const GROUP_LABELS: Record<SeoGroup, string> = {
  basic: "Basic SEO",
  additional: "Additional",
  title: "Title Readability",
  readability: "Content Readability",
};

const POWER_WORDS = new Set(
  `best ultimate essential proven easy simple complete guide amazing effortless instant secret powerful
  affordable cheap free top quick fast smart surprising remarkable stunning durable expert step-by-step
  definitive comprehensive must-have exclusive incredible genuine real honest critical crucial vital
  practical reliable important new now how why mistakes avoid warning beware never ultimate truth
  revealed review reviewed compared vs save savings budget premium perfect brilliant boost painless`
    .split(/\s+/)
    .filter(Boolean),
);
const SENTIMENT_WORDS = new Set(
  `best amazing easy great perfect beautiful love happy brilliant stunning affordable durable
  safe strong top boost win save worst bad avoid mistake mistakes damage problem problems fail
  risk risky warning danger costly expensive ugly rot pests leaks cheap quick simple proven
  essential ultimate smart real honest`
    .split(/\s+/)
    .filter(Boolean),
);

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "'", lsquo: "'",
  rdquo: '"', ldquo: '"', ndash: "-", mdash: "-", hellip: "...",
};

export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, e) => ENTITIES[e.toLowerCase()] ?? m);
}

export function stripHtml(html: string): string {
  return decodeEntities(
    html
      .replace(/<(style|script)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<\/(p|div|h[1-6]|li|td|th|tr|figcaption|blockquote)>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** Lower-case, straight quotes, hyphens/spaces unified, single spaces. */
export function norm(s: string): string {
  return decodeEntities(s)
    .toLowerCase()
    .replace(/[‘’‛]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const WORD_RE = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
export const countWords = (text: string) => (text.match(WORD_RE) ?? []).length;

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Whole-phrase, case-insensitive matches of a keyword in plain text. */
export function countPhrase(text: string, phrase: string): number {
  const p = norm(phrase);
  if (!p) return 0;
  const re = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRe(p)}(?![\\p{L}\\p{N}])`, "gu");
  return (norm(text).match(re) ?? []).length;
}
const has = (text: string, phrase: string) => countPhrase(text, phrase) > 0;

export function parseKeywords(raw: string | null | undefined): string[] {
  const seen = new Set<string>();
  return String(raw ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k && !seen.has(k.toLowerCase()) && seen.add(k.toLowerCase()));
}

type Link = { href: string; rel: string; text: string };
function links(html: string): Link[] {
  return [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map((m) => {
    const attrs = m[1];
    return {
      href: attrs.match(/\bhref\s*=\s*["']([^"']*)["']/i)?.[1] ?? "",
      rel: (attrs.match(/\brel\s*=\s*["']([^"']*)["']/i)?.[1] ?? "").toLowerCase(),
      text: stripHtml(m[2]),
    };
  });
}

export function bandOf(score: number, hasKeyword = true): SeoResult["band"] {
  if (!hasKeyword) return "none";
  return score > 80 ? "good" : score > 50 ? "ok" : "poor";
}

export function analyzeSeo(input: SeoInput): SeoResult {
  const keywords = parseKeywords(input.focusKeyword);
  const kw = keywords[0] ?? "";
  const secondary = keywords[1] ?? "";
  const html = input.html || "";
  const text = stripHtml(html);
  const words = countWords(text);
  const siteName = input.siteName ?? "";
  const seoTitle = (input.seoTitle || "").trim() || (siteName ? `${input.title} | ${siteName}` : input.title);
  const seoDescription = (input.seoDescription || "").trim() || (input.excerpt || "").trim();
  const domain = (input.siteDomain ?? "").replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "").toLowerCase();

  const tests: SeoTest[] = [];
  const add = (id: string, group: SeoGroup, weight: number, ratio: number, passMsg: string, failMsg: string) => {
    const r = Math.max(0, Math.min(1, ratio));
    tests.push({ id, group, weight, earned: +(weight * r).toFixed(2), pass: r >= 1, partial: r > 0 && r < 1, message: r >= 1 ? passMsg : failMsg });
  };

  if (!kw) {
    return {
      score: 0,
      band: "none",
      tests: [],
      stats: {
        words, density: 0, keywordCount: 0, secondaryDensity: 0, internalLinks: 0, externalLinks: 0,
        dofollowExternal: 0, images: 0, longestParagraph: 0, seoTitle, seoDescription,
      },
    };
  }

  // --- structure
  const headings = [...html.matchAll(/<h([2-4])\b[^>]*>([\s\S]*?)<\/h\1>/gi)].map((m) => stripHtml(m[2]));
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => countWords(stripHtml(m[1])));
  const longestParagraph = paragraphs.length ? Math.max(...paragraphs) : 0;
  const imgTags = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const alts = imgTags.map((t) => decodeEntities(t.match(/\balt\s*=\s*["']([^"']*)["']/i)?.[1] ?? ""));
  if (input.featuredImage && input.featuredImageAlt) alts.push(input.featuredImageAlt);
  const hasVideo = /<(iframe|video)\b/i.test(html);
  const all = links(html).filter((l) => l.href && !l.href.startsWith("mailto:") && !l.href.startsWith("tel:"));
  const isInternal = (href: string) =>
    href.startsWith("/") || href.startsWith("#") || (domain !== "" && href.toLowerCase().includes(domain));
  const internal = all.filter((l) => isInternal(l.href) && !l.href.startsWith("#"));
  const external = all.filter((l) => /^https?:\/\//i.test(l.href) && !isInternal(l.href));
  const dofollow = external.filter((l) => !/\b(nofollow|sponsored|ugc)\b/.test(l.rel));
  const kwCount = countPhrase(text, kw);
  const density = words ? (kwCount / words) * 100 : 0;
  const secCount = secondary ? countPhrase(text, secondary) : 0;
  const secondaryDensity = words ? (secCount / words) * 100 : 0;

  // ---------------- Basic SEO
  add("kw_title", "basic", 8, has(seoTitle, kw) ? 1 : 0,
    "Hurray! You're using the Focus Keyword in the SEO Title.",
    "Add the Focus Keyword to the SEO title.");
  add("kw_desc", "basic", 5, has(seoDescription, kw) ? 1 : 0,
    "Focus Keyword used inside SEO Meta Description.",
    "Add the Focus Keyword to your SEO Meta Description.");
  const slugText = input.slug.replace(/[-_/]+/g, " ");
  const kwSlugWords = norm(kw).replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean);
  add("kw_url", "basic", 5, has(slugText, kwSlugWords.join(" ")) ? 1 : 0,
    "Focus Keyword used in the URL.",
    "Use the Focus Keyword in the URL (slug).");
  const opening = text.slice(0, Math.max(200, Math.ceil(text.length * 0.1)));
  add("kw_start", "basic", 5, has(opening, kw) ? 1 : 0,
    "Focus Keyword appears in the first 10% of the content.",
    "Use the Focus Keyword near the beginning of your content (first 10%).");
  add("kw_content", "basic", 5, kwCount > 0 ? 1 : 0,
    "Focus Keyword found in the content.",
    "Focus Keyword doesn't appear in the content.");
  const lengthRatio = words >= 2500 ? 1 : words >= 2000 ? 0.8 : words >= 1500 ? 0.6 : words >= 1000 ? 0.4 : words >= 600 ? 0.2 : 0;
  add("length", "basic", 8, lengthRatio,
    `Content is ${words.toLocaleString("en-US")} words long. Good job!`,
    `Content is ${words.toLocaleString("en-US")} words long. Aim for at least 2,500 words.`);

  // ---------------- Additional
  add("kw_subheading", "additional", 5, headings.some((h) => has(h, kw)) ? 1 : 0,
    "Focus Keyword found in the subheading(s).",
    "Use the Focus Keyword in at least one H2/H3 subheading.");
  add("kw_alt", "additional", 4, alts.some((a) => has(a, kw)) ? 1 : 0,
    "Focus Keyword found in image alt attribute(s).",
    "Add an image with the Focus Keyword as alt text.");
  const d = +density.toFixed(2);
  const densityRatio = d >= 1 && d <= 2.5 ? 1 : (d >= 0.5 && d < 1) || (d > 2.5 && d <= 3) ? 0.5 : 0;
  add("density", "additional", 6, densityRatio,
    `Keyword Density is ${d}%, the Focus Keyword appears ${kwCount} times.`,
    d > 2.5
      ? `Keyword Density is ${d}%, which is too high. Aim for 1–2.5%.`
      : `Keyword Density is ${d}%. Aim for around 1–2.5% (${kwCount} uses in ${words} words).`);
  add("url_length", "additional", 2, input.slug.length <= 75 ? 1 : 0,
    `URL is ${input.slug.length} characters long. Kudos!`,
    `URL is ${input.slug.length} characters long. Keep it under 75.`);
  add("ext_links", "additional", 3, external.length > 0 ? 1 : 0,
    `You're linking to external resources (${external.length}).`,
    "Link out to external resources.");
  add("dofollow", "additional", 3, dofollow.length > 0 ? 1 : 0,
    `At least one external link is DoFollow (${dofollow.length}).`,
    "Add a DoFollow link to an authoritative external resource (affiliate links don't count).");
  add("internal_links", "additional", 5, internal.length >= 3 ? 1 : internal.length > 0 ? 0.6 : 0,
    `You are linking to other resources on your website (${internal.length}).`,
    internal.length ? `Only ${internal.length} internal link(s). Add at least 3.` : "Add internal links to other posts on this site.");
  const used = (input.otherKeywords ?? []).map(norm).includes(norm(kw));
  add("kw_unique", "additional", 2, used ? 0 : 1,
    "You haven't used this Focus Keyword before.",
    "This Focus Keyword is already used by another post.");
  if (secondary) {
    const inContent = secCount > 0;
    const inHeading = headings.some((h) => has(h, secondary));
    add("secondary", "additional", 4, (inContent ? 0.5 : 0) + (inHeading ? 0.5 : 0),
      `Secondary keyword "${secondary}" is in the content and a subheading.`,
      `Use the secondary keyword "${secondary}" ${inContent ? "in a subheading" : "in the content and a subheading"}.`);
  }

  // ---------------- Title readability
  const kwAt = norm(seoTitle).indexOf(norm(kw));
  add("title_kw_start", "title", 3, kwAt >= 0 && kwAt <= norm(seoTitle).length / 2 ? 1 : 0,
    "Focus Keyword used at the beginning of SEO title.",
    "Use the Focus Keyword near the beginning of the SEO title.");
  const titleWords = norm(seoTitle).split(/[^\p{L}\p{N}'-]+/u).filter(Boolean);
  add("title_number", "title", 2, /\d/.test(seoTitle) ? 1 : 0,
    "You are using a number in your SEO title.",
    "Use a number in your SEO title (a year, a count, a step total).");
  add("title_power", "title", 2, titleWords.some((w) => POWER_WORDS.has(w)) ? 1 : 0,
    "Your title contains a power word.",
    "Add a power word (e.g. best, easy, complete, proven) to the SEO title.");
  add("title_sentiment", "title", 1, titleWords.some((w) => SENTIMENT_WORDS.has(w)) ? 1 : 0,
    "Your title has a positive or negative sentiment.",
    "Give your title some sentiment (positive or negative).");
  add("title_length", "title", 3, seoTitle.length >= 30 && seoTitle.length <= 60 ? 1 : seoTitle.length <= 70 ? 0.5 : 0,
    `SEO title is ${seoTitle.length} characters.`,
    `SEO title is ${seoTitle.length} characters. Keep it between 30 and 60.`);
  add("desc_length", "title", 3, seoDescription.length >= 120 && seoDescription.length <= 160 ? 1 : seoDescription.length >= 50 ? 0.5 : 0,
    `Meta description is ${seoDescription.length} characters.`,
    seoDescription.length ? `Meta description is ${seoDescription.length} characters. Aim for 120–160.` : "Write a meta description.");

  // ---------------- Content readability
  add("short_paragraphs", "readability", 3, longestParagraph <= 120 ? 1 : 0,
    "You are using short paragraphs.",
    `Longest paragraph is ${longestParagraph} words. Keep paragraphs under 120 words.`);
  add("media", "readability", 4, imgTags.length + (hasVideo ? 1 : 0) > 0 || Boolean(input.featuredImage) ? 1 : 0,
    `Your content contains images and/or video(s).`,
    "Add a few images or a video to your content.");
  add("no_h1", "readability", 1, /<h1\b/i.test(html) ? 0 : 1,
    "The content has no H1 (the post title is the only H1).",
    "Remove H1 headings from the body; use H2/H3 instead.");
  const conclusion = html.match(/<h[23]\b[^>]*>[^<]*(conclusion|final thoughts|final verdict|wrapping up|bottom line|summary|in closing|takeaway)[\s\S]*$/i);
  const closing = conclusion ? stripHtml(conclusion[0]) : text.slice(Math.floor(text.length * 0.85));
  add("kw_conclusion", "readability", 2, has(closing, kw) ? 1 : 0,
    "Focus Keyword is used in the conclusion.",
    "Mention the Focus Keyword again in the conclusion.");
  add("featured", "readability", 2, input.featuredImage ? 1 : 0,
    "Post has a featured image.",
    "Set a featured image (used for social shares and the blog grid).");

  const possible = tests.reduce((s, t) => s + t.weight, 0);
  const earned = tests.reduce((s, t) => s + t.earned, 0);
  const score = Math.round((earned / possible) * 100);
  return {
    score,
    band: bandOf(score),
    tests,
    stats: {
      words, density: d, keywordCount: kwCount, secondaryDensity: +secondaryDensity.toFixed(2),
      internalLinks: internal.length, externalLinks: external.length, dofollowExternal: dofollow.length,
      images: imgTags.length, longestParagraph, seoTitle, seoDescription,
    },
  };
}
