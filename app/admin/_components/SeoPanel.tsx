"use client";
import { useDeferredValue, useMemo, useState } from "react";
import { analyzeSeo, GROUP_LABELS, parseKeywords, type SeoGroup, type SeoInput } from "@/lib/seo/analyze";

type Props = {
  input: Omit<SeoInput, "seoTitle" | "seoDescription" | "focusKeyword">;
  focusKeyword: string; seoTitle: string; seoDescription: string;
  canonicalUrl: string; robotsNoindex: boolean; siteUrl: string;
  onChange: (patch: Partial<{ focusKeyword: string; seoTitle: string; seoDescription: string; canonicalUrl: string; robotsNoindex: boolean }>) => void;
};

/** Rank Math-style metabox: snippet editor, focus keywords, checklist and live score. */
export default function SeoPanel(p: Props) {
  const [tab, setTab] = useState<"general" | "advanced" | "schema">("general");
  const [kwDraft, setKwDraft] = useState("");
  const [closed, setClosed] = useState(false);
  const deferredHtml = useDeferredValue(p.input.html);
  const keywords = parseKeywords(p.focusKeyword);
  const result = useMemo(
    () => analyzeSeo({ ...p.input, html: deferredHtml, focusKeyword: p.focusKeyword, seoTitle: p.seoTitle, seoDescription: p.seoDescription }),
    [p.input, deferredHtml, p.focusKeyword, p.seoTitle, p.seoDescription],
  );
  const secondaryScores = useMemo(
    () => keywords.slice(1).map((k) => analyzeSeo({ ...p.input, html: deferredHtml, focusKeyword: k, seoTitle: p.seoTitle, seoDescription: p.seoDescription }).score),
    [keywords.join(","), p.input, deferredHtml, p.seoTitle, p.seoDescription], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const title = result.stats.seoTitle;
  const desc = result.stats.seoDescription;
  const setKeywords = (list: string[]) => p.onChange({ focusKeyword: list.join(",") });
  const addKw = () => {
    const k = kwDraft.replace(/,/g, " ").trim();
    if (k && !keywords.some((x) => x.toLowerCase() === k.toLowerCase())) setKeywords([...keywords, k].slice(0, 5));
    setKwDraft("");
  };
  const bold = (text: string) => {
    const kw = keywords[0];
    if (!kw) return text;
    const i = text.toLowerCase().indexOf(kw.toLowerCase());
    return i < 0 ? text : <>{text.slice(0, i)}<b>{text.slice(i, i + kw.length)}</b>{text.slice(i + kw.length)}</>;
  };
  const groups = (["basic", "additional", "title", "readability"] as SeoGroup[]).map((g) => ({ g, tests: result.tests.filter((t) => t.group === g) }));

  return (
    <div className={`postbox rm-box${closed ? " closed" : ""}`}>
      <div className="postbox-header">
        <h2 className="rm-head">
          Rank Math SEO
          <span className={`rm-score ${result.band}`}>{keywords.length ? `${result.score} / 100` : "N/A"}</span>
        </h2>
        <button type="button" onClick={() => setClosed(!closed)} aria-expanded={!closed} aria-label="Toggle panel">{closed ? "▾" : "▴"}</button>
      </div>
      <div className="inside">
        <div className="rm-tabs" role="tablist">
          {(["general", "advanced", "schema"] as const).map((t) => (
            <button type="button" key={t} role="tab" aria-selected={tab === t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
              {t === "general" ? "General" : t === "advanced" ? "Advanced" : "Schema"}
            </button>
          ))}
        </div>

        {tab === "general" && (
          <>
            <div className="serp" aria-label="Search preview">
              <div className="url"><span className="fav">🏠</span><span>{p.siteUrl.replace(/^https?:\/\//, "")} › {p.input.slug || "…"}</span></div>
              <div className="ttl">{title || "Title"}</div>
              <div className="dsc">{desc ? bold(desc.length > 160 ? desc.slice(0, 157) + "…" : desc) : "Write a meta description to control how this page looks in search results."}</div>
            </div>
            <div className="rm-field">
              <label htmlFor="rm-title">SEO Title <span className="description">({p.seoTitle.length || title.length} / 60)</span></label>
              <input id="rm-title" type="text" value={p.seoTitle} placeholder={title} onChange={(e) => p.onChange({ seoTitle: e.target.value })} />
              <Meter len={title.length} min={30} max={60} />
            </div>
            <div className="rm-field">
              <label htmlFor="rm-desc">Meta Description <span className="description">({desc.length} / 160)</span></label>
              <textarea id="rm-desc" rows={3} value={p.seoDescription} placeholder={desc || "Summarise the post in 120–160 characters, with the focus keyword."} onChange={(e) => p.onChange({ seoDescription: e.target.value })} />
              <Meter len={desc.length} min={120} max={160} />
            </div>
            <div className="rm-field">
              <label htmlFor="rm-kw">Focus Keyword <span className="description">— the first is primary; add up to 4 secondary keywords</span></label>
              <div className="rm-kws">
                {keywords.map((k, i) => (
                  <span key={k} className={`kw${i === 0 ? " primary" : ""}`}>
                    {k}
                    {i === 0 ? <b className={`rm-score ${result.band}`} style={{ padding: "0 5px" }}>{result.score}</b> : <b style={{ background: "#a7aaad" }}>{secondaryScores[i - 1]}</b>}
                    <button type="button" aria-label={`Remove ${k}`} onClick={() => setKeywords(keywords.filter((x) => x !== k))}>×</button>
                  </span>
                ))}
                <input id="rm-kw" type="text" value={kwDraft} placeholder={keywords.length ? "Add another keyword" : "Example: vinyl skirting"}
                  onChange={(e) => setKwDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addKw(); } }}
                  onBlur={addKw} />
              </div>
            </div>
            {keywords.length > 0 ? (
              <>
                <div className="rm-stats">
                  <span>{result.stats.words.toLocaleString("en-US")} words</span>
                  <span>Density {result.stats.density}% ({result.stats.keywordCount}×)</span>
                  <span>{result.stats.internalLinks} internal links</span>
                  <span>{result.stats.externalLinks} external ({result.stats.dofollowExternal} DoFollow)</span>
                  <span>{result.stats.images} images</span>
                </div>
                {groups.map(({ g, tests }) => {
                  const errs = tests.filter((t) => !t.pass).length;
                  return (
                    <details key={g} className="rm-group" open={g === "basic" || errs > 0}>
                      <summary>{GROUP_LABELS[g]}<span className={`errs ${errs ? "bad" : "ok"}`}>{errs ? `${errs} Error${errs > 1 ? "s" : ""}` : "All Good"}</span></summary>
                      <ul>
                        {tests.map((t) => (
                          <li key={t.id} className={t.pass ? "pass" : t.partial ? "partial" : "fail"}>
                            <span className="ico" aria-hidden="true">{t.pass ? "✓" : t.partial ? "!" : "✕"}</span>
                            <span>{t.message}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  );
                })}
              </>
            ) : (
              <p className="description">Add a focus keyword to see the SEO analysis and score.</p>
            )}
          </>
        )}

        {tab === "advanced" && (
          <>
            <div className="rm-field">
              <label style={{ display: "flex", gap: 6, alignItems: "center", fontWeight: 400 }}>
                <input type="checkbox" checked={p.robotsNoindex} onChange={(e) => p.onChange({ robotsNoindex: e.target.checked })} />
                No Index — hide this page from search engines
              </label>
            </div>
            <div className="rm-field">
              <label htmlFor="rm-canonical">Canonical URL</label>
              <input id="rm-canonical" type="url" value={p.canonicalUrl} placeholder={`${p.siteUrl}/${p.input.slug}/`} onChange={(e) => p.onChange({ canonicalUrl: e.target.value })} />
              <span className="description">Leave empty to use this page&apos;s own URL.</span>
            </div>
          </>
        )}

        {tab === "schema" && (
          <div>
            <p>This content is published with <strong>Article (BlogPosting)</strong> and <strong>BreadcrumbList</strong> structured data, built automatically from the title, SEO description, featured image, author and dates.</p>
            <p className="description">Test the live URL in Google&apos;s Rich Results Test after publishing.</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Meter({ len, min, max }: { len: number; min: number; max: number }) {
  const pct = Math.min(100, (len / max) * 100);
  const color = len === 0 ? "#a7aaad" : len >= min && len <= max ? "#10ac84" : len > max ? "#ee5253" : "#ff9f43";
  return <div className="rm-meter"><span style={{ width: `${pct}%`, background: color }} /></div>;
}
