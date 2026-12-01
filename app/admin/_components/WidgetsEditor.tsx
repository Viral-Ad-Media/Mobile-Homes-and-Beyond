"use client";
import { useState } from "react";
import { saveWidgets } from "@/lib/admin/actions/site";
import type { Widget } from "@/lib/content";

const KINDS: { type: Widget["type"]; name: string; desc: string; make: () => Widget }[] = [
  { type: "about", name: "About & disclosure", desc: "Short site description plus the affiliate disclosure.", make: () => ({ type: "about", title: "", text: "", disclosure: "As an Amazon Associate we earn from qualifying purchases." }) },
  { type: "categories", name: "Categories", desc: "A list of your categories.", make: () => ({ type: "categories", title: "Categories" }) },
  { type: "recent", name: "Recent Posts", desc: "Your site's most recent posts.", make: () => ({ type: "recent", title: "Recent posts", count: 5 }) },
  { type: "menu", name: "Navigation Menu", desc: "Shows the Footer menu from Appearance → Menus.", make: () => ({ type: "menu", title: "Links" }) },
  { type: "html", name: "Custom HTML", desc: "Any text, links or a banner (HTML is cleaned before saving).", make: () => ({ type: "html", title: "", html: "" }) },
];

type Item = { key: number; open: boolean; w: Widget };
let seq = 0;

export default function WidgetsEditor({ initial }: { initial: Widget[] }) {
  const [items, setItems] = useState<Item[]>(initial.map((w) => ({ key: seq++, open: false, w })));
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const patch = (key: number, p: Partial<Widget>) => { setItems((l) => l.map((i) => (i.key === key ? { ...i, w: { ...i.w, ...p } as Widget } : i))); setMsg(null); };
  const move = (idx: number, d: -1 | 1) => setItems((l) => { const j = idx + d; if (j < 0 || j >= l.length) return l; const c = [...l]; [c[idx], c[j]] = [c[j], c[idx]]; return c; });

  async function save() {
    setSaving(true);
    await saveWidgets("footer", items.map((i) => i.w));
    setSaving(false);
    setMsg("Widgets saved.");
  }

  return (
    <>
      {msg && <div className="notice notice-success"><p>{msg}</p></div>}
      <div className="widgets-holder">
        <div>
          <h2 style={{ fontSize: 14 }}>Available Widgets</h2>
          <p className="description">Click “Add” to put a widget in the footer (up to 6).</p>
          {KINDS.map((k) => (
            <div key={k.type} className="widget">
              <div className="widget-top" style={{ cursor: "default" }}>
                <span>{k.name}</span>
                <button type="button" className="button button-small" disabled={items.length >= 6} onClick={() => { setItems((l) => [...l, { key: seq++, open: true, w: k.make() }]); setMsg(null); }}>Add</button>
              </div>
              <div style={{ padding: "6px 12px", fontSize: 12, color: "#646970" }}>{k.desc}</div>
            </div>
          ))}
        </div>
        <div className="postbox">
          <div className="postbox-header"><h2>Footer</h2><button type="button" className="button button-primary" style={{ margin: 6 }} disabled={saving} onClick={save}>{saving ? "Saving…" : "Save"}</button></div>
          <div className="inside">
            {items.length === 0 && <p>No widgets. The footer will only show the copyright line.</p>}
            {items.map((it, idx) => {
              const kind = KINDS.find((k) => k.type === it.w.type)!;
              const w = it.w;
              return (
                <div key={it.key} className="widget">
                  <div className="widget-top" onClick={() => setItems((l) => l.map((x) => (x.key === it.key ? { ...x, open: !x.open } : x)))}>
                    <span>{kind.name}{w.title ? <span style={{ fontWeight: 400 }}>: {w.title}</span> : null}</span>
                    <span aria-hidden="true">{it.open ? "▲" : "▼"}</span>
                  </div>
                  {it.open && (
                    <div className="widget-inside">
                      <label>Title<input type="text" value={w.title} onChange={(e) => patch(it.key, { title: e.target.value })} /></label>
                      {w.type === "about" && (
                        <>
                          <label>Text<textarea rows={3} value={w.text} onChange={(e) => patch(it.key, { text: e.target.value })} /></label>
                          <label>Affiliate disclosure<textarea rows={2} value={w.disclosure} onChange={(e) => patch(it.key, { disclosure: e.target.value })} /></label>
                        </>
                      )}
                      {w.type === "recent" && <label>Number of posts to show<input type="number" min={1} max={20} value={w.count} onChange={(e) => patch(it.key, { count: Number(e.target.value) })} style={{ width: 80 }} /></label>}
                      {w.type === "html" && <label>Content<textarea rows={6} value={w.html} onChange={(e) => patch(it.key, { html: e.target.value })} style={{ fontFamily: "monospace" }} /></label>}
                      <div className="menu-item-actions">
                        <button type="button" className="button-link" disabled={idx === 0} onClick={() => move(idx, -1)}>↑ Move up</button>
                        <button type="button" className="button-link" disabled={idx === items.length - 1} onClick={() => move(idx, 1)}>↓ Move down</button>
                        <button type="button" className="button-link button-link-delete" onClick={() => { setItems((l) => l.filter((x) => x.key !== it.key)); setMsg(null); }}>Delete</button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
