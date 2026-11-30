"use client";
import Link from "next/link";
import { useState } from "react";
import { deleteMedia } from "@/lib/admin/actions/media";
import { wpDate } from "@/lib/admin/util";

type Item = { id: number; url: string; filename: string; mime: string; title: string; alt: string; size: number | null; width: number | null; height: number | null; uploadedAt: string };

const kb = (n: number | null) => (n == null ? "" : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.round(n / 1024)} KB`);

export default function MediaLibrary({ items, mode, search, type }: { items: Item[]; mode: "grid" | "list"; search: string; type: string }) {
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState<number[]>([]);
  const toggle = (id: number) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const q = (extra: Record<string, string>) => {
    const p = new URLSearchParams({ ...(search ? { s: search } : {}), ...(type ? { type } : {}), ...(mode === "list" ? { mode } : {}), ...extra });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const s = p.toString();
    return `/admin/media/${s ? `?${s}` : ""}`;
  };

  return (
    <form action={deleteMedia} onSubmit={(e) => { if (!confirm(`Delete ${sel.length} file(s) permanently? This can't be undone.`)) e.preventDefault(); }}>
      {sel.map((id) => <input key={id} type="hidden" name="ids" value={id} />)}
      <div className="media-grid-toolbar">
        <Link href={q({ mode: "" })} className={`button${mode === "grid" ? " button-primary" : ""}`} aria-label="Grid view">▦</Link>
        <Link href={q({ mode: "list" })} className={`button${mode === "list" ? " button-primary" : ""}`} aria-label="List view">☰</Link>
        <select aria-label="Filter by type" value={type} onChange={(e) => (window.location.href = q({ type: e.target.value }))}>
          <option value="">All media items</option>
          <option value="image">Images</option>
          <option value="video">Video</option>
          <option value="other">Documents</option>
        </select>
        {!selecting ? (
          <button type="button" className="button" onClick={() => setSelecting(true)}>Bulk select</button>
        ) : (
          <>
            <button type="button" className="button" onClick={() => { setSelecting(false); setSel([]); }}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={!sel.length}>Delete permanently ({sel.length})</button>
          </>
        )}
        <span className="grow" />
        <input type="search" aria-label="Search media" placeholder="Search media" defaultValue={search}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); window.location.href = q({ s: (e.target as HTMLInputElement).value }); } }} />
      </div>
      {items.length === 0 ? (
        <p className="no-items">No media files found.</p>
      ) : mode === "grid" ? (
        <ul className="attachments" aria-label="Media items">
          {items.map((m) => (
            <li key={m.id} className={sel.includes(m.id) ? "selected" : undefined} onClick={selecting ? () => toggle(m.id) : undefined}>
              {m.mime.startsWith("image/") ? <img src={m.url} alt={m.alt} loading="lazy" /> : <div className="file-icon">{m.mime.startsWith("video/") ? "🎬" : "📄"}<br />{m.filename}</div>}
              {selecting ? (sel.includes(m.id) && <span className="check">✓</span>) : <Link href={`/admin/media/${m.id}/`} aria-label={`Edit ${m.title || m.filename}`} />}
            </li>
          ))}
        </ul>
      ) : (
        <table className="wp-list-table widefat striped">
          <thead><tr><td className="check-column"><input type="checkbox" aria-label="Select all" checked={sel.length === items.length} onChange={() => { setSelecting(true); setSel(sel.length === items.length ? [] : items.map((i) => i.id)); }} /></td><th>File</th><th>Alt text</th><th>Size</th><th>Date</th></tr></thead>
          <tbody>
            {items.map((m) => (
              <tr key={m.id}>
                <th className="check-column"><input type="checkbox" aria-label={`Select ${m.filename}`} checked={sel.includes(m.id)} onChange={() => { setSelecting(true); toggle(m.id); }} /></th>
                <td style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  {m.mime.startsWith("image/") ? <img src={m.url} alt="" width={60} height={60} style={{ objectFit: "cover" }} loading="lazy" /> : <span style={{ fontSize: 30 }}>📄</span>}
                  <span><strong><Link href={`/admin/media/${m.id}/`}>{m.title || m.filename}</Link></strong><br /><span className="description">{m.filename}</span></span>
                </td>
                <td>{m.alt || <span style={{ color: "#d63638" }}>Missing</span>}</td>
                <td>{kb(m.size)}{m.width ? <><br /><span className="description">{m.width}×{m.height}</span></> : null}</td>
                <td>{wpDate(m.uploadedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </form>
  );
}
