"use client";
import { useEffect, useState } from "react";
import { getProductLibrary, saveProductJson } from "@/lib/admin/actions/products";
import { emptyProduct, productHtml, type ProductBlock } from "@/lib/admin/blocks";
import MediaModal from "./MediaModal";

type LibItem = Awaited<ReturnType<typeof getProductLibrary>>[number];

/** Affiliate product box designer: fill in, pick a look, see it live, insert. */
export default function ProductDesigner({
  initial, blob, canSave, onInsert, onClose, standalone,
}: {
  initial?: ProductBlock & { id?: number }; blob: boolean; canSave: boolean;
  onInsert?: (html: string) => void; onClose: () => void; standalone?: boolean;
}) {
  const [p, setP] = useState<ProductBlock & { id?: number }>(initial ?? emptyProduct);
  const [lib, setLib] = useState<LibItem[]>([]);
  const [media, setMedia] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = (patch: Partial<ProductBlock>) => setP((x) => ({ ...x, ...patch }));
  useEffect(() => { if (!standalone) getProductLibrary().then(setLib); }, [standalone]);

  const valid = /^https?:\/\//i.test(p.url) && p.name.trim();

  async function save() {
    const r = await saveProductJson({ ...p, rating: p.rating, featured: p.featured });
    if (r.error) setMsg(r.error);
    else { setP((x) => ({ ...x, id: r.id })); setMsg("Saved to your product library."); if (standalone) window.location.href = "/admin/products/?message=Product+saved."; }
  }

  const body = (
    <div className="pd-grid">
      <div className="pd-form">
        {!standalone && lib.length > 0 && (
          <label>Start from a saved product
            <select value={p.id ?? ""} onChange={(e) => {
              const it = lib.find((l) => l.id === Number(e.target.value));
              if (it) setP({ id: it.id, name: it.name, url: it.url, image: it.image, imageAlt: it.name, price: it.price, rating: it.rating, badge: it.badge, description: it.description, pros: it.pros, buttonText: it.buttonText, layout: it.layout, accent: it.accent, featured: it.featured });
            }}>
              <option value="">— New product —</option>
              {lib.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
        )}
        <label>Product name<input type="text" value={p.name} onChange={(e) => set({ name: e.target.value })} required /></label>
        <label>Product URL (affiliate link)<span>The image, title and button all link here (nofollow, sponsored).</span>
          <input type="url" value={p.url} onChange={(e) => set({ url: e.target.value })} placeholder="https://amzn.to/…" required />
        </label>
        <label>Product image
          <div style={{ display: "flex", gap: 6 }}>
            <input type="text" value={p.image} onChange={(e) => set({ image: e.target.value })} placeholder="Image URL" />
            <button type="button" className="button" onClick={() => setMedia(true)}>Choose</button>
          </div>
        </label>
        <label>Image alt text<input type="text" value={p.imageAlt ?? ""} onChange={(e) => set({ imageAlt: e.target.value })} placeholder={p.name} /></label>
        <div className="pd-row">
          <label>Price<input type="text" value={p.price} onChange={(e) => set({ price: e.target.value })} placeholder="$46.95" /></label>
          <label>Rating (0–5)<input type="number" min={0} max={5} step={0.1} value={p.rating} onChange={(e) => set({ rating: e.target.value })} /></label>
        </div>
        <div className="pd-row">
          <label>Badge<input type="text" value={p.badge} onChange={(e) => set({ badge: e.target.value })} placeholder="Top pick" /></label>
          <label>Button text<input type="text" value={p.buttonText} onChange={(e) => set({ buttonText: e.target.value })} /></label>
        </div>
        <label>Short description<textarea rows={2} value={p.description} onChange={(e) => set({ description: e.target.value })} /></label>
        <label>Pros<span>One per line</span><textarea rows={3} value={p.pros} onChange={(e) => set({ pros: e.target.value })} /></label>
        <div>
          <strong style={{ color: "#1d2327" }}>Layout</strong>
          <div className="pd-choice" style={{ marginTop: 4 }}>
            {(["horizontal", "card", "compact"] as const).map((l) => (
              <button type="button" key={l} className={p.layout === l ? "active" : ""} onClick={() => set({ layout: l })}>{l[0].toUpperCase() + l.slice(1)}</button>
            ))}
          </div>
        </div>
        <div>
          <strong style={{ color: "#1d2327" }}>Accent color</strong>
          <div className="pd-choice" style={{ marginTop: 4 }}>
            {([["", "Green"], ["yellow", "Yellow"], ["dark", "Dark"]] as const).map(([v, l]) => (
              <button type="button" key={v} className={p.accent === v ? "active" : ""} onClick={() => set({ accent: v })}>{l}</button>
            ))}
          </div>
        </div>
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontWeight: 400 }}>
          <input type="checkbox" checked={p.featured} onChange={(e) => set({ featured: e.target.checked })} /> Highlight this product (featured border)
        </label>
      </div>
      <div>
        <div className="pd-preview">
          <div className="label">Live preview</div>
          <div dangerouslySetInnerHTML={{ __html: productHtml(p) }} onClick={(e) => e.preventDefault()} />
        </div>
        {msg && <p className="description">{msg}</p>}
      </div>
    </div>
  );

  return (
    <>
      {standalone ? (
        <div>
          {body}
          <p className="submit"><button type="button" className="button button-primary button-large" disabled={!valid} onClick={save}>{p.id ? "Update Product" : "Save Product"}</button></p>
        </div>
      ) : (
        <div className="wp-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <div className="wp-modal" role="dialog" aria-modal="true" aria-label="Affiliate product">
            <header><h2>{initial?.name ? "Edit Affiliate Product" : "Insert Affiliate Product"}</h2><button type="button" onClick={onClose} aria-label="Close">×</button></header>
            <div className="modal-body">{body}</div>
            <footer>
              {canSave && <button type="button" className="button" disabled={!valid} onClick={save} style={{ marginRight: "auto" }}>{p.id ? "Update in library" : "Save to library"}</button>}
              <button type="button" className="button" onClick={onClose}>Cancel</button>
              <button type="button" className="button button-primary" disabled={!valid} onClick={() => onInsert?.(productHtml(p))}>{initial?.name ? "Update product box" : "Insert into post"}</button>
            </footer>
          </div>
        </div>
      )}
      {media && (
        <MediaModal blob={blob} title="Choose product image" button="Use this image" onClose={() => setMedia(false)}
          onSelect={(m) => { if (m[0]) set({ image: m[0].url, imageAlt: m[0].alt || p.imageAlt }); setMedia(false); }} />
      )}
    </>
  );
}
