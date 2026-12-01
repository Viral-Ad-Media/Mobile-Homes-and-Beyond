"use client";
import Link from "next/link";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { autosaveEntry, saveEntry, type SaveState } from "@/lib/admin/actions/entries";
import { addCategoryJson } from "@/lib/admin/actions/terms";
import { buttonsHtml, columnsHtml, galleryHtml, parseProduct, tocHeadings, type ProductBlock } from "@/lib/admin/blocks";
import { slugify } from "@/lib/admin/util";
import { countWords, stripHtml } from "@/lib/seo/analyze";
import MediaModal from "./MediaModal";
import ProductDesigner from "./ProductDesigner";
import SeoPanel from "./SeoPanel";

export type EditorEntry = {
  id: number | null; type: "post" | "page"; title: string; slug: string; status: string; publishedAt: string | null; updatedAt: string | null;
  html: string; excerpt: string; seoTitle: string; seoDescription: string; focusKeyword: string; featuredImage: string; featuredImageAlt: string;
  showToc: boolean; categories: string[]; tags: string[]; authorId: string | null; canonicalUrl: string; robotsNoindex: boolean;
};
type Autosave = { title: string; html: string; excerpt: string; seoTitle: string | null; seoDescription: string | null; focusKeyword: string; createdAt: string } | null;

export default function PostEditor({
  entry, categories, allTags, authors, canPublish, canManageCats, canChangeAuthor, canProducts, blob, siteUrl, siteName,
  otherKeywords, autosave, revisionCount, initialMessage,
}: {
  entry: EditorEntry; categories: { slug: string; name: string; parent: string | null }[]; allTags: string[];
  authors: { id: string; name: string }[]; canPublish: boolean; canManageCats: boolean; canChangeAuthor: boolean; canProducts: boolean;
  blob: boolean; siteUrl: string; siteName: string; otherKeywords: string[]; autosave: Autosave; revisionCount: number; initialMessage?: string;
}) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveEntry, initialMessage ? { saved: true, message: initialMessage } : {});
  const [id, setId] = useState(entry.id);
  const [title, setTitle] = useState(entry.title);
  const [slug, setSlug] = useState(entry.slug);
  const [slugEdit, setSlugEdit] = useState(false);
  const [html, setHtml] = useState(entry.html);
  const [mode, setMode] = useState<"visual" | "text">("visual");
  const [excerpt, setExcerpt] = useState(entry.excerpt);
  const [seo, setSeo] = useState({ seoTitle: entry.seoTitle, seoDescription: entry.seoDescription, focusKeyword: entry.focusKeyword, canonicalUrl: entry.canonicalUrl, robotsNoindex: entry.robotsNoindex });
  const [featured, setFeatured] = useState({ url: entry.featuredImage, alt: entry.featuredImageAlt });
  const [cats, setCats] = useState(entry.categories);
  const [catList, setCatList] = useState(categories);
  const [newCat, setNewCat] = useState<string | null>(null);
  const [tags, setTags] = useState(entry.tags);
  const [tagDraft, setTagDraft] = useState("");
  const [showToc, setShowToc] = useState(entry.showToc);
  const [visibility, setVisibility] = useState(entry.status === "private" ? "private" : "public");
  const [date, setDate] = useState(entry.publishedAt ? toLocal(entry.publishedAt) : "");
  const [editDate, setEditDate] = useState(false);
  const [modal, setModal] = useState<null | "media" | "featured" | "gallery" | "product" | "buttons">(null);
  const [productEdit, setProductEdit] = useState<{ el: Element; data: ProductBlock } | null>(null);
  const [galleryCols, setGalleryCols] = useState(3);
  const [dirty, setDirty] = useState(false);
  const [autosaved, setAutosaved] = useState<string | null>(null);
  const [showAutosaveNotice, setShowAutosaveNotice] = useState(Boolean(autosave));
  const visual = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const range = useRef<Range | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const isNew = !id;
  const status = entry.status;

  // keep the visual editor's DOM in sync when switching modes or replacing content
  const loadVisual = useCallback((h: string) => { if (visual.current) visual.current.innerHTML = h; }, []);
  useEffect(() => { if (mode === "visual") loadVisual(html); }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (state.saved) setDirty(false); if (state.id && !id) setId(state.id); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  const touch = () => setDirty(true);
  const updateHtml = (h: string) => { setHtml(h); touch(); };

  // ---------- autosave every 60 s ----------
  const latest = useRef({ id, title, html, excerpt, seo, dirty });
  latest.current = { id, title, html, excerpt, seo, dirty };
  useEffect(() => {
    const t = setInterval(async () => {
      const l = latest.current;
      if (!l.dirty) return;
      const r = await autosaveEntry({ id: l.id, type: entry.type, title: l.title, html: l.html, excerpt: l.excerpt, seoTitle: l.seo.seoTitle, seoDescription: l.seo.seoDescription, focusKeyword: l.seo.focusKeyword });
      if (r.error) return;
      if (r.id && !l.id) { setId(r.id); window.history.replaceState(null, "", `/admin/post/${r.id}/`); }
      if (r.at) setAutosaved(new Date(r.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    }, 60_000);
    return () => clearInterval(t);
  }, [entry.type]);
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (latest.current.dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  // ---------- editor commands ----------
  const saveSel = () => {
    const s = window.getSelection();
    if (s && s.rangeCount && visual.current?.contains(s.anchorNode)) range.current = s.getRangeAt(0).cloneRange();
  };
  const restoreSel = () => {
    visual.current?.focus();
    const s = window.getSelection();
    if (range.current && s) { s.removeAllRanges(); s.addRange(range.current); }
  };
  const exec = (cmd: string, val?: string) => {
    restoreSel();
    document.execCommand(cmd, false, val);
    saveSel();
    if (visual.current) updateHtml(visual.current.innerHTML);
  };
  const insertHtml = (h: string) => {
    if (mode === "visual") {
      restoreSel();
      if (!range.current) { visual.current!.insertAdjacentHTML("beforeend", h); }
      else document.execCommand("insertHTML", false, h);
      updateHtml(visual.current!.innerHTML);
    } else {
      const ta = textarea.current!;
      const s = ta.selectionStart, e = ta.selectionEnd;
      updateHtml(html.slice(0, s) + h + html.slice(e));
    }
  };
  const addLink = () => {
    const url = window.prompt("Link URL (https://… or /internal-page/)");
    if (url) exec("createLink", url);
  };

  // click a product box in the visual editor to edit it
  const onVisualClick = (e: React.MouseEvent) => {
    const el = (e.target as Element).closest(".mhb-product");
    if (el && visual.current?.contains(el)) {
      e.preventDefault();
      setProductEdit({ el, data: parseProduct(el) });
      setModal("product");
    }
  };

  // ---------- derived ----------
  const words = useMemo(() => countWords(stripHtml(html)), [html]);
  const headings = useMemo(() => tocHeadings(html), [html]);
  const seoInput = useMemo(
    () => ({ title, slug: slug || slugify(title), html, excerpt, featuredImage: featured.url || null, featuredImageAlt: featured.alt || null, siteName, siteDomain: siteUrl, otherKeywords }),
    [title, slug, html, excerpt, featured, siteName, siteUrl, otherKeywords],
  );
  const permalink = `${siteUrl}/${slug || slugify(title) || "…"}/`;
  const future = date && new Date(date).getTime() > Date.now() + 60_000;
  const primaryLabel = !canPublish ? "Submit for Review" : isNew || status === "draft" || status === "pending" ? (future ? "Schedule" : "Publish") : future ? "Schedule" : "Update";
  const statusLabel: Record<string, string> = { published: "Published", future: "Scheduled", pending: "Pending Review", draft: "Draft", private: "Privately Published" };

  function addTag() {
    const add = tagDraft.split(",").map((t) => t.trim()).filter(Boolean);
    if (add.length) { setTags((t) => [...new Set([...t, ...add])]); touch(); }
    setTagDraft("");
  }

  return (
    <div className="wrap">
      <h1 className="wp-heading">{isNew ? `Add New ${entry.type === "page" ? "Page" : "Post"}` : `Edit ${entry.type === "page" ? "Page" : "Post"}`}</h1>
      {!isNew && <Link href={`/admin/post/new/?type=${entry.type}`} className="page-title-action">Add New</Link>}
      <hr className="wp-header-end" />
      {state.error && <div className="notice notice-error"><p>{state.error}</p></div>}
      {state.saved && state.message && !pending && !dirty && (
        <div className="notice notice-success"><p>{state.message} {slug && status !== "draft" && <a href={`/${slug}/`} target="_blank" rel="noreferrer">View {entry.type}</a>}</p></div>
      )}
      {showAutosaveNotice && autosave && (
        <div className="notice notice-warning">
          <p>There is an autosave of this {entry.type} that is more recent than the version below.{" "}
            <button type="button" className="button-link" onClick={() => {
              setTitle(autosave.title); updateHtml(autosave.html); loadVisual(autosave.html); setExcerpt(autosave.excerpt);
              setSeo((s) => ({ ...s, seoTitle: autosave.seoTitle ?? s.seoTitle, seoDescription: autosave.seoDescription ?? s.seoDescription, focusKeyword: autosave.focusKeyword || s.focusKeyword }));
              setShowAutosaveNotice(false);
            }}>Restore the autosave</button>{" "}
            <span className="description">({new Date(autosave.createdAt).toLocaleString("en-US")})</span>
          </p>
          <button type="button" className="notice-dismiss" onClick={() => setShowAutosaveNotice(false)} aria-label="Dismiss">✕</button>
        </div>
      )}

      <form ref={formRef} action={action} onSubmit={() => { if (mode === "visual" && visual.current) setHtml(visual.current.innerHTML); }}>
        <input type="hidden" name="id" value={id ?? ""} />
        <input type="hidden" name="type" value={entry.type} />
        <input type="hidden" name="html" value={html} />
        <input type="hidden" name="slug" value={slug || slugify(title)} />
        <input type="hidden" name="excerpt" value={excerpt} />
        <input type="hidden" name="seoTitle" value={seo.seoTitle} />
        <input type="hidden" name="seoDescription" value={seo.seoDescription} />
        <input type="hidden" name="focusKeyword" value={seo.focusKeyword} />
        <input type="hidden" name="canonicalUrl" value={seo.canonicalUrl} />
        {seo.robotsNoindex && <input type="hidden" name="robotsNoindex" value="on" />}
        <input type="hidden" name="featuredImage" value={featured.url} />
        <input type="hidden" name="featuredImageAlt" value={featured.alt} />
        <input type="hidden" name="tags" value={tags.join(",")} />
        {showToc && <input type="hidden" name="showToc" value="on" />}
        <input type="hidden" name="visibility" value={visibility} />
        <input type="hidden" name="publishedAt" value={date ? new Date(date).toISOString() : ""} />

        <div className="post-body">
          <div className="post-body-content">
            <div>
              <div className="titlewrap">
                <label htmlFor="title" style={{ position: "absolute", left: -9999 }}>Add title</label>
                <input id="title" name="title" type="text" value={title} placeholder="Add title" autoComplete="off"
                  onChange={(e) => { setTitle(e.target.value); if (isNew && !slugEdit && status !== "published") setSlug(slugify(e.target.value)); touch(); }} />
              </div>
              <div className="edit-slug-box">
                <strong>Permalink:</strong>
                {slugEdit ? (
                  <>
                    <span>{siteUrl}/</span>
                    <input type="text" value={slug} onChange={(e) => { setSlug(e.target.value); touch(); }} aria-label="URL slug" />
                    <span>/</span>
                    <button type="button" className="button button-small" onClick={() => { setSlug(slugify(slug) || slugify(title)); setSlugEdit(false); }}>OK</button>
                  </>
                ) : (
                  <>
                    <a href={permalink.replace(siteUrl, "")} target="_blank" rel="noreferrer">{permalink}</a>
                    <button type="button" className="button button-small" onClick={() => setSlugEdit(true)}>Edit</button>
                  </>
                )}
              </div>
            </div>

            <div>
              <div className="wp-editor-tabs">
                <div className="media-buttons">
                  <button type="button" className="button" onClick={() => { saveSel(); setModal("media"); }}>🖼️ Add Media</button>
                  <button type="button" className="button" onClick={() => { saveSel(); setProductEdit(null); setModal("product"); }}>🛒 Add Product</button>
                  <button type="button" className="button" onClick={() => { saveSel(); setModal("gallery"); }}>▦ Gallery</button>
                  <button type="button" className="button" onClick={() => { saveSel(); insertHtml(columnsHtml(2)); }}>▥ 2 Columns</button>
                  <button type="button" className="button" onClick={() => { saveSel(); insertHtml(columnsHtml(3)); }}>▥ 3 Columns</button>
                  <button type="button" className="button" onClick={() => { saveSel(); setModal("buttons"); }}>⬚ Buttons</button>
                </div>
                <div>
                  <button type="button" className={`wp-switch-editor${mode === "visual" ? " active" : ""}`} onClick={() => setMode("visual")}>Visual</button>
                  <button type="button" className={`wp-switch-editor${mode === "text" ? " active" : ""}`} onClick={() => { if (visual.current) setHtml(visual.current.innerHTML); setMode("text"); }}>Text</button>
                </div>
              </div>
              <div className="wp-editor">
                {mode === "visual" ? (
                  <>
                    <div className="mce-toolbar" role="toolbar" aria-label="Formatting" onMouseDown={(e) => { if ((e.target as HTMLElement).tagName === "BUTTON") e.preventDefault(); }}>
                      <select aria-label="Paragraph format" defaultValue="" onChange={(e) => { exec("formatBlock", e.target.value); e.target.value = ""; }}>
                        <option value="" disabled>Paragraph</option>
                        <option value="P">Paragraph</option>
                        <option value="H2">Heading 2</option>
                        <option value="H3">Heading 3</option>
                        <option value="H4">Heading 4</option>
                        <option value="BLOCKQUOTE">Quote</option>
                        <option value="PRE">Preformatted</option>
                      </select>
                      <span className="sep" />
                      <button type="button" title="Bold" onClick={() => exec("bold")}><b>B</b></button>
                      <button type="button" title="Italic" onClick={() => exec("italic")}><i>I</i></button>
                      <button type="button" title="Strikethrough" onClick={() => exec("strikeThrough")}><s>S</s></button>
                      <span className="sep" />
                      <button type="button" title="Bulleted list" onClick={() => exec("insertUnorderedList")}>•≡</button>
                      <button type="button" title="Numbered list" onClick={() => exec("insertOrderedList")}>1≡</button>
                      <button type="button" title="Blockquote" onClick={() => exec("formatBlock", "BLOCKQUOTE")}>❝</button>
                      <span className="sep" />
                      <button type="button" title="Align left" onClick={() => exec("justifyLeft")}>⯇</button>
                      <button type="button" title="Align center" onClick={() => exec("justifyCenter")}>≡</button>
                      <span className="sep" />
                      <button type="button" title="Insert/edit link" onClick={addLink}>🔗</button>
                      <button type="button" title="Remove link" onClick={() => exec("unlink")}>⛓️‍💥</button>
                      <button type="button" title="Horizontal line" onClick={() => exec("insertHorizontalRule")}>―</button>
                      <span className="sep" />
                      <button type="button" title="Undo" onClick={() => exec("undo")}>↶</button>
                      <button type="button" title="Redo" onClick={() => exec("redo")}>↷</button>
                      <button type="button" title="Clear formatting" onClick={() => exec("removeFormat")}>Tx</button>
                    </div>
                    <div
                      ref={visual}
                      className="wp-visual entry-content"
                      contentEditable
                      suppressContentEditableWarning
                      role="textbox"
                      aria-multiline="true"
                      aria-label="Post content"
                      onInput={() => updateHtml(visual.current!.innerHTML)}
                      onKeyUp={saveSel}
                      onMouseUp={saveSel}
                      onBlur={saveSel}
                      onClick={onVisualClick}
                    />
                  </>
                ) : (
                  <textarea ref={textarea} className="wp-text" value={html} onChange={(e) => updateHtml(e.target.value)} aria-label="Post content (HTML)" spellCheck={false} />
                )}
                <div className="wp-editor-status">
                  <span>Word count: {words.toLocaleString("en-US")}</span>
                  <span>{autosaved ? `Draft autosaved at ${autosaved}.` : entry.updatedAt ? `Last edited ${new Date(entry.updatedAt).toLocaleString("en-US")}` : ""}</span>
                </div>
              </div>
            </div>

            <SeoPanel
              input={seoInput}
              focusKeyword={seo.focusKeyword}
              seoTitle={seo.seoTitle}
              seoDescription={seo.seoDescription}
              canonicalUrl={seo.canonicalUrl}
              robotsNoindex={seo.robotsNoindex}
              siteUrl={siteUrl}
              onChange={(patch) => { setSeo((s) => ({ ...s, ...patch })); touch(); }}
            />

            <div className="postbox">
              <div className="postbox-header"><h2>Excerpt</h2></div>
              <div className="inside">
                <textarea rows={3} style={{ width: "100%" }} value={excerpt} onChange={(e) => { setExcerpt(e.target.value); touch(); }} aria-label="Excerpt" />
                <p className="description">Excerpts are optional hand-crafted summaries of your content, shown on the blog page.</p>
              </div>
            </div>
          </div>

          <div className="side-sortables">
            <div className="postbox">
              <div className="postbox-header"><h2>Publish</h2></div>
              <div className="inside nopad">
                <div className="minor-publishing-actions">
                  {(isNew || status === "draft" || status === "pending") ? (
                    <button className="button" name="intent" value="draft" disabled={pending}>Save Draft</button>
                  ) : <span />}
                  {slug && <a className="button" href={`/${slug}/`} target="_blank" rel="noreferrer">{status === "published" ? "View" : "Preview"}</a>}
                </div>
                <div className="misc-pub-section">📌 Status: <strong>{isNew ? "Draft" : statusLabel[status] ?? status}</strong></div>
                <div className="misc-pub-section">
                  👁 Visibility:
                  <select value={visibility} onChange={(e) => { setVisibility(e.target.value); touch(); }} aria-label="Visibility">
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                  </select>
                </div>
                <div className="misc-pub-section">
                  📅 {future ? "Schedule for:" : status === "published" ? "Published on:" : "Publish"}{" "}
                  {editDate ? (
                    <input type="datetime-local" value={date} onChange={(e) => { setDate(e.target.value); touch(); }} aria-label="Publish date" />
                  ) : (
                    <>
                      <strong>{date ? new Date(date).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" }) : "immediately"}</strong>
                      <button type="button" className="button-link" onClick={() => setEditDate(true)}>Edit</button>
                    </>
                  )}
                </div>
                {revisionCount > 0 && id && (
                  <div className="misc-pub-section">🕘 Revisions: <strong>{revisionCount}</strong> <Link href={`/admin/post/${id}/revisions/`}>Browse</Link></div>
                )}
                {canChangeAuthor && (
                  <div className="misc-pub-section">
                    👤 Author:
                    <select name="authorId" defaultValue={entry.authorId ?? ""} aria-label="Author">
                      {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                )}
                <div id="major-publishing-actions">
                  {id ? <TrashLink id={id} type={entry.type} /> : <span />}
                  <button className="button button-primary button-large" name="intent" value={!canPublish ? "pending" : "publish"} disabled={pending}>
                    {pending ? "Saving…" : primaryLabel}
                  </button>
                </div>
              </div>
            </div>

            {entry.type === "post" && (
              <div className="postbox">
                <div className="postbox-header"><h2>Categories</h2></div>
                <div className="inside">
                  <ul className="cat-checklist" style={{ maxHeight: 200 }}>
                    {catList.filter((c) => !c.parent).map((c) => (
                      <li key={c.slug}>
                        <label><input type="checkbox" name="categories" value={c.slug} checked={cats.includes(c.slug)} onChange={() => { setCats((x) => (x.includes(c.slug) ? x.filter((y) => y !== c.slug) : [...x, c.slug])); touch(); }} /> {c.name}</label>
                        {catList.some((k) => k.parent === c.slug) && (
                          <ul className="children">
                            {catList.filter((k) => k.parent === c.slug).map((k) => (
                              <li key={k.slug}><label><input type="checkbox" name="categories" value={k.slug} checked={cats.includes(k.slug)} onChange={() => { setCats((x) => (x.includes(k.slug) ? x.filter((y) => y !== k.slug) : [...x, k.slug])); touch(); }} /> {k.name}</label></li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p className="description" style={{ marginBottom: 0 }}>The first ticked category is the primary one.</p>
                  {canManageCats && (newCat === null ? (
                    <p style={{ marginBottom: 0 }}><button type="button" className="button-link" onClick={() => setNewCat("")}>+ Add New Category</button></p>
                  ) : (
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <input type="text" value={newCat} onChange={(e) => setNewCat(e.target.value)} aria-label="New category name" style={{ flex: 1 }} />
                      <button type="button" className="button" onClick={async () => {
                        const r = await addCategoryJson(newCat, null);
                        if (r.error) return alert(r.error);
                        setCatList((l) => [...l, { slug: r.slug!, name: r.name!, parent: null }]);
                        setCats((x) => [...x, r.slug!]);
                        setNewCat(null);
                      }}>Add</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {entry.type === "post" && (
              <div className="postbox">
                <div className="postbox-header"><h2>Tags</h2></div>
                <div className="inside">
                  <div style={{ display: "flex", gap: 6 }}>
                    <input type="text" list="all-tags" value={tagDraft} onChange={(e) => setTagDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(); } }} aria-label="Add tag" style={{ flex: 1 }} />
                    <datalist id="all-tags">{allTags.map((t) => <option key={t} value={t} />)}</datalist>
                    <button type="button" className="button" onClick={addTag}>Add</button>
                  </div>
                  <p className="howto" style={{ margin: "4px 0 0" }}>Separate tags with commas</p>
                  <div className="tagchecklist">
                    {tags.map((t) => (
                      <span key={t}><button type="button" aria-label={`Remove ${t}`} onClick={() => { setTags((x) => x.filter((y) => y !== t)); touch(); }}>ⓧ</button>{t}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="postbox">
              <div className="postbox-header"><h2>Table of Contents</h2></div>
              <div className="inside">
                <label className="toggle">
                  <span>Show a table of contents on this {entry.type}</span>
                  <input type="checkbox" checked={showToc} onChange={(e) => { setShowToc(e.target.checked); touch(); }} />
                  <span className="switch" aria-hidden="true" />
                </label>
                {showToc && (
                  headings.length >= 3 ? (
                    <div className="toc-preview">
                      <strong>Contents</strong>
                      <ol>{headings.slice(0, 30).map((h, i) => <li key={i} className={h.level === 3 ? "h3" : undefined}>{h.text}</li>)}</ol>
                    </div>
                  ) : (
                    <p className="description">Built from the H2 and H3 headings. It appears once the {entry.type} has at least 3 headings (now {headings.length}).</p>
                  )
                )}
              </div>
            </div>

            <div className="postbox">
              <div className="postbox-header"><h2>Featured image</h2></div>
              <div className="inside">
                {featured.url ? (
                  <>
                    <img className="featured-preview" src={featured.url} alt={featured.alt} onClick={() => setModal("featured")} />
                    <label style={{ display: "grid", gap: 3, marginBottom: 8 }}>Alt text
                      <input type="text" value={featured.alt} onChange={(e) => { setFeatured((f) => ({ ...f, alt: e.target.value })); touch(); }} />
                    </label>
                    <button type="button" className="button-link button-link-delete" onClick={() => { setFeatured({ url: "", alt: "" }); touch(); }}>Remove featured image</button>
                  </>
                ) : (
                  <button type="button" className="button-link" onClick={() => setModal("featured")}>Set featured image</button>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>

      {(modal === "media" || modal === "featured" || modal === "gallery") && (
        <MediaModal
          blob={blob}
          multiple={modal === "gallery"}
          title={modal === "featured" ? "Featured image" : modal === "gallery" ? "Create gallery" : "Add Media"}
          button={modal === "featured" ? "Set featured image" : modal === "gallery" ? "Insert gallery" : "Insert into post"}
          onClose={() => setModal(null)}
          extra={modal === "gallery" ? (
            <label>Gallery columns
              <select value={galleryCols} onChange={(e) => setGalleryCols(Number(e.target.value))}>
                <option value={2}>2</option><option value={3}>3</option><option value={4}>4</option>
              </select>
            </label>
          ) : undefined}
          onSelect={(items) => {
            if (modal === "featured") { setFeatured({ url: items[0].url, alt: items[0].alt }); touch(); }
            else if (modal === "gallery") insertHtml(galleryHtml(items.map((m) => ({ url: m.url, alt: m.alt, caption: m.caption })), galleryCols));
            else for (const m of items) insertHtml(
              m.mime.startsWith("image/")
                ? `<figure><img src="${m.url}" alt="${m.alt.replace(/"/g, "&quot;")}"${m.width ? ` width="${m.width}" height="${m.height}"` : ""} />${m.caption ? `<figcaption>${m.caption}</figcaption>` : ""}</figure>`
                : m.mime.startsWith("video/") ? `<video src="${m.url}" controls></video>` : `<p><a href="${m.url}">${m.title || m.filename}</a></p>`,
            );
            setModal(null);
          }}
        />
      )}
      {modal === "product" && (
        <ProductDesigner
          blob={blob}
          canSave={canProducts}
          initial={productEdit?.data}
          onClose={() => { setModal(null); setProductEdit(null); }}
          onInsert={(h) => {
            if (productEdit && visual.current?.contains(productEdit.el)) {
              productEdit.el.outerHTML = h;
              updateHtml(visual.current.innerHTML);
            } else insertHtml(h + "<p><br></p>");
            setModal(null);
            setProductEdit(null);
          }}
        />
      )}
      {modal === "buttons" && <ButtonsModal onClose={() => setModal(null)} onInsert={(h) => { insertHtml(h); setModal(null); }} />}
    </div>
  );
}

function TrashLink({ id, type }: { id: number; type: string }) {
  return (
    <button
      type="button"
      className="button-link submitdelete"
      onClick={async () => {
        if (!confirm(`Move this ${type} to the Trash?`)) return;
        const { bulkEntries } = await import("@/lib/admin/actions/entries");
        const fd = new FormData();
        fd.set("ids", String(id));
        fd.set("action", "trash");
        fd.set("back", type === "page" ? "/admin/pages/" : "/admin/posts/");
        await bulkEntries(fd);
      }}
    >
      Move to Trash
    </button>
  );
}

function ButtonsModal({ onClose, onInsert }: { onClose: () => void; onInsert: (html: string) => void }) {
  const [btns, setBtns] = useState([{ text: "Learn more", url: "", style: "primary" as "primary" | "outline" | "yellow", sponsored: false }]);
  const [center, setCenter] = useState(false);
  const set = (i: number, patch: Partial<(typeof btns)[number]>) => setBtns((b) => b.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className="wp-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="wp-modal small" role="dialog" aria-modal="true" aria-label="Buttons">
        <header><h2>Insert Buttons</h2><button type="button" onClick={onClose} aria-label="Close">×</button></header>
        <div className="modal-body" style={{ display: "grid", gap: 14 }}>
          {btns.map((b, i) => (
            <div key={i} className="pd-form" style={{ borderBottom: "1px solid #dcdcde", paddingBottom: 12 }}>
              <div className="pd-row">
                <label>Text<input type="text" value={b.text} onChange={(e) => set(i, { text: e.target.value })} /></label>
                <label>Style
                  <select value={b.style} onChange={(e) => set(i, { style: e.target.value as typeof b.style })}>
                    <option value="primary">Filled</option><option value="outline">Outline</option><option value="yellow">Yellow</option>
                  </select>
                </label>
              </div>
              <label>URL<input type="text" value={b.url} onChange={(e) => set(i, { url: e.target.value })} placeholder="https://… or /page/" /></label>
              <label style={{ display: "flex", gap: 6, alignItems: "center", fontWeight: 400 }}><input type="checkbox" checked={b.sponsored} onChange={(e) => set(i, { sponsored: e.target.checked })} /> Affiliate link (nofollow, sponsored)</label>
              {btns.length > 1 && <button type="button" className="button-link button-link-delete" onClick={() => setBtns((x) => x.filter((_, j) => j !== i))}>Remove button</button>}
            </div>
          ))}
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button type="button" className="button" onClick={() => setBtns((b) => [...b, { text: "", url: "", style: "outline", sponsored: false }])}>+ Add another button</button>
            <label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={center} onChange={(e) => setCenter(e.target.checked)} /> Center</label>
          </div>
          <div className="pd-preview" style={{ minHeight: 0 }}>
            <div className="label">Preview</div>
            <div className="wp-visual" style={{ minHeight: 0, padding: 0 }} dangerouslySetInnerHTML={{ __html: buttonsHtml(btns.map((b) => ({ ...b, url: b.url || "#" })), center) }} />
          </div>
        </div>
        <footer>
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="button" className="button button-primary" disabled={!btns.some((b) => b.text && b.url)} onClick={() => onInsert(buttonsHtml(btns, center))}>Insert</button>
        </footer>
      </div>
    </div>
  );
}

function toLocal(iso: string) {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}
