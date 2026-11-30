"use client";
import { useState } from "react";
import { saveMenu } from "@/lib/admin/actions/site";
import type { MenuItem } from "@/lib/content";

type Flat = { key: number; label: string; href: string; depth: 0 | 1; open: boolean };
type Source = { label: string; href: string };
let seq = 0;

const flatten = (items: MenuItem[]): Flat[] =>
  items.flatMap((i) => [
    { key: seq++, label: i.label, href: i.href, depth: 0 as const, open: false },
    ...(i.children ?? []).map((c) => ({ key: seq++, label: c.label, href: c.href, depth: 1 as const, open: false })),
  ]);
const nest = (flat: Flat[]): MenuItem[] => {
  const out: MenuItem[] = [];
  for (const f of flat) {
    if (f.depth === 1 && out.length) (out[out.length - 1].children ??= []).push({ label: f.label, href: f.href });
    else out.push({ label: f.label, href: f.href });
  }
  return out;
};

export default function MenuEditor({ menus, pages, posts, categories }: {
  menus: { primary: MenuItem[]; footer: MenuItem[] }; pages: Source[]; posts: Source[]; categories: Source[];
}) {
  const [loc, setLoc] = useState<"primary" | "footer">("primary");
  const [items, setItems] = useState<Record<"primary" | "footer", Flat[]>>({ primary: flatten(menus.primary), footer: flatten(menus.footer) });
  const [picked, setPicked] = useState<string[]>([]);
  const [custom, setCustom] = useState({ label: "", href: "https://" });
  const [panel, setPanel] = useState<"pages" | "posts" | "categories" | "custom">("pages");
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const list = items[loc];
  const setList = (fn: (l: Flat[]) => Flat[]) => { setItems((s) => ({ ...s, [loc]: fn(s[loc]) })); setMsg(null); };
  const patch = (key: number, p: Partial<Flat>) => setList((l) => l.map((f) => (f.key === key ? { ...f, ...p } : f)));
  const move = (i: number, d: -1 | 1) => setList((l) => {
    const j = i + d;
    if (j < 0 || j >= l.length) return l;
    const c = [...l]; [c[i], c[j]] = [c[j], c[i]];
    if (c[0].depth === 1) c[0] = { ...c[0], depth: 0 };
    return c;
  });
  const add = (srcs: Source[]) => setList((l) => [...l, ...srcs.map((s) => ({ key: seq++, label: s.label, href: s.href, depth: 0 as const, open: false }))]);
  const sources = panel === "pages" ? pages : panel === "posts" ? posts : categories;

  async function save() {
    setSaving(true);
    await saveMenu(loc, nest(list));
    setSaving(false);
    setMsg(`${loc === "primary" ? "Primary" : "Footer"} menu saved.`);
  }

  return (
    <>
      <div className="media-grid-toolbar">
        <label htmlFor="menu-loc"><strong>Select a menu to edit:</strong></label>
        <select id="menu-loc" value={loc} onChange={(e) => { setLoc(e.target.value as "primary" | "footer"); setMsg(null); }}>
          <option value="primary">Primary menu (header)</option>
          <option value="footer">Footer menu</option>
        </select>
      </div>
      {msg && <div className="notice notice-success"><p>{msg}</p></div>}
      <div className="nav-menus">
        <div>
          <h2 style={{ fontSize: 14 }}>Add menu items</h2>
          <div className="postbox">
            <div className="media-tabs" style={{ margin: 0, flexWrap: "wrap" }}>
              {(["pages", "posts", "categories", "custom"] as const).map((p) => (
                <button key={p} type="button" className={panel === p ? "active" : ""} onClick={() => { setPanel(p); setPicked([]); }}>{p === "custom" ? "Custom Links" : p[0].toUpperCase() + p.slice(1)}</button>
              ))}
            </div>
            <div className="inside">
              {panel === "custom" ? (
                <div className="menu-item-settings" style={{ border: 0, padding: 0 }}>
                  <label>URL<input type="text" value={custom.href} onChange={(e) => setCustom({ ...custom, href: e.target.value })} /></label>
                  <label>Link Text<input type="text" value={custom.label} onChange={(e) => setCustom({ ...custom, label: e.target.value })} /></label>
                  <p><button type="button" className="button" disabled={!custom.label || !/^(\/|https?:\/\/|#|mailto:)/.test(custom.href)} onClick={() => { add([custom]); setCustom({ label: "", href: "https://" }); }}>Add to Menu</button></p>
                </div>
              ) : (
                <>
                  <div style={{ maxHeight: 260, overflow: "auto", display: "grid", gap: 4 }}>
                    {sources.length === 0 && <p className="description">Nothing here yet.</p>}
                    {sources.map((s) => (
                      <label key={s.href} style={{ display: "flex", gap: 6 }}>
                        <input type="checkbox" checked={picked.includes(s.href)} onChange={() => setPicked((p) => (p.includes(s.href) ? p.filter((x) => x !== s.href) : [...p, s.href]))} />
                        {s.label}
                      </label>
                    ))}
                  </div>
                  <p style={{ display: "flex", justifyContent: "space-between", marginTop: 10 }}>
                    <button type="button" className="button-link" onClick={() => setPicked(sources.map((s) => s.href))}>Select All</button>
                    <button type="button" className="button" disabled={!picked.length} onClick={() => { add(sources.filter((s) => picked.includes(s.href))); setPicked([]); }}>Add to Menu</button>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="postbox">
          <div className="postbox-header"><h2>Menu structure</h2><button type="button" className="button button-primary" style={{ margin: 6 }} disabled={saving} onClick={save}>{saving ? "Saving…" : "Save Menu"}</button></div>
          <div className="inside">
            <p className="description">Use the arrows to reorder items. “Indent” makes an item a dropdown under the one above it.</p>
            {list.length === 0 && <p>This menu is empty. Add items from the column on the left.</p>}
            {list.map((f, i) => (
              <div key={f.key} className={`menu-item depth-${f.depth}`}>
                <div className="menu-item-bar">
                  <span>{f.label || "(no label)"} {f.depth === 1 && <span className="item-type">sub item</span>}</span>
                  <button type="button" className="button-link" aria-expanded={f.open} onClick={() => patch(f.key, { open: !f.open })}>{f.open ? "▲" : "▼"}<span style={{ position: "absolute", left: -9999 }}>Edit {f.label}</span></button>
                </div>
                {f.open && (
                  <div className="menu-item-settings">
                    <label>Navigation Label<input type="text" value={f.label} onChange={(e) => patch(f.key, { label: e.target.value })} /></label>
                    <label>URL<input type="text" value={f.href} onChange={(e) => patch(f.key, { href: e.target.value })} /></label>
                    <div className="menu-item-actions">
                      <button type="button" className="button-link" disabled={i === 0} onClick={() => move(i, -1)}>↑ Up one</button>
                      <button type="button" className="button-link" disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓ Down one</button>
                      {f.depth === 0 && i > 0 && <button type="button" className="button-link" onClick={() => patch(f.key, { depth: 1 })}>→ Indent (sub item)</button>}
                      {f.depth === 1 && <button type="button" className="button-link" onClick={() => patch(f.key, { depth: 0 })}>← Out from under</button>}
                      <button type="button" className="button-link button-link-delete" onClick={() => setList((l) => { const c = l.filter((x) => x.key !== f.key); if (c[0]?.depth === 1) c[0] = { ...c[0], depth: 0 }; return c; })}>Remove</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
