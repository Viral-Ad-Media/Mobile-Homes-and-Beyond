"use client";
import { useEffect, useMemo, useState } from "react";
import { getMediaLibrary, saveMediaMeta } from "@/lib/admin/actions/media";
import Uploader from "./Uploader";

export type MediaRow = Awaited<ReturnType<typeof getMediaLibrary>>[number];

export default function MediaModal({
  title = "Select or Upload Media", button = "Select", multiple = false, blob, onSelect, onClose, extra,
}: {
  title?: string; button?: string; multiple?: boolean; blob: boolean;
  onSelect: (items: MediaRow[]) => void; onClose: () => void; extra?: React.ReactNode;
}) {
  const [tab, setTab] = useState<"upload" | "library">("library");
  const [items, setItems] = useState<MediaRow[] | null>(null);
  const [sel, setSel] = useState<number[]>([]);
  const [q, setQ] = useState("");
  const [detail, setDetail] = useState<{ alt: string; title: string; caption: string } | null>(null);

  useEffect(() => { getMediaLibrary().then(setItems); }, []);
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const shown = useMemo(
    () => (items ?? []).filter((m) => !q || `${m.filename} ${m.title} ${m.alt}`.toLowerCase().includes(q.toLowerCase())),
    [items, q],
  );
  const last = items?.find((m) => m.id === sel[sel.length - 1]);
  useEffect(() => { setDetail(last ? { alt: last.alt, title: last.title, caption: last.caption } : null); }, [last?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (id: number) => setSel((s) => (multiple ? (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]) : [id]));

  async function confirm() {
    if (last && detail && (detail.alt !== last.alt || detail.title !== last.title || detail.caption !== last.caption)) {
      await saveMediaMeta(last.id, detail);
    }
    const chosen = sel.map((id) => items!.find((m) => m.id === id)!).filter(Boolean)
      .map((m) => (m.id === last?.id && detail ? { ...m, ...detail } : m));
    onSelect(chosen);
  }

  return (
    <div className="wp-modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="wp-modal" role="dialog" aria-modal="true" aria-label={title}>
        <header><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Close dialog">×</button></header>
        <div className="modal-body">
          <div className="media-tabs">
            <button type="button" className={tab === "upload" ? "active" : ""} onClick={() => setTab("upload")}>Upload files</button>
            <button type="button" className={tab === "library" ? "active" : ""} onClick={() => setTab("library")}>Media Library</button>
          </div>
          {tab === "upload" ? (
            <Uploader blob={blob} onUploaded={(m) => { setItems((s) => [{ ...m, uploadedAt: String(m.uploadedAt) } as MediaRow, ...(s ?? [])]); setSel((x) => (multiple ? [...x, m.id] : [m.id])); setTab("library"); }} />
          ) : (
            <div className="media-split">
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 10, gap: 8 }}>
                  <span className="description">{items ? `${shown.length} items` : "Loading…"}</span>
                  <input type="search" placeholder="Search media" value={q} onChange={(e) => setQ(e.target.value)} />
                </div>
                <ul className="attachments">
                  {shown.map((m) => (
                    <li key={m.id} className={sel.includes(m.id) ? "selected" : undefined} onClick={() => pick(m.id)} title={m.filename}>
                      {m.mime.startsWith("image/") ? <img src={m.url} alt={m.alt} loading="lazy" /> : <span className="fname" style={{ position: "static" }}>{m.filename}</span>}
                      {sel.includes(m.id) && <span className="check">✓</span>}
                    </li>
                  ))}
                </ul>
              </div>
              <aside className="attachment-details">
                {last && detail ? (
                  <>
                    <h3 style={{ fontSize: 12, textTransform: "uppercase", color: "#646970", marginBottom: 8 }}>Attachment Details</h3>
                    {last.mime.startsWith("image/") && <img src={last.url} alt="" />}
                    <p style={{ margin: "0 0 10px" }}><strong>{last.filename}</strong><br />{last.width && `${last.width} × ${last.height} px · `}{last.size ? `${Math.round(last.size / 1024)} KB` : ""}</p>
                    <label>Alternative Text<textarea rows={2} value={detail.alt} onChange={(e) => setDetail({ ...detail, alt: e.target.value })} /></label>
                    <span className="description" style={{ fontSize: 11, display: "block", marginBottom: 8 }}>Describe the image. Include the focus keyword where it fits naturally.</span>
                    <label>Title<input type="text" value={detail.title} onChange={(e) => setDetail({ ...detail, title: e.target.value })} /></label>
                    <label>Caption<textarea rows={2} value={detail.caption} onChange={(e) => setDetail({ ...detail, caption: e.target.value })} /></label>
                    <label>File URL<input type="text" readOnly value={last.url} onFocus={(e) => e.target.select()} /></label>
                    {extra}
                  </>
                ) : (
                  <p className="description">Select an item to see its details.</p>
                )}
              </aside>
            </div>
          )}
        </div>
        <footer>
          {multiple && sel.length > 0 && <span className="description" style={{ marginRight: "auto" }}>{sel.length} selected · <button type="button" className="button-link" onClick={() => setSel([])}>Clear</button></span>}
          <button type="button" className="button button-primary button-large" disabled={!sel.length} onClick={confirm}>{button}</button>
        </footer>
      </div>
    </div>
  );
}
