"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { uploadFile } from "./upload";

type Box = { x: number; y: number; w: number; h: number }; // in canvas pixels

/**
 * Crop, rotate, flip and scale an image in the browser, then save the result
 * as a new media file (the original stays untouched, so nothing is lost).
 */
export default function ImageEditor({ id, url, filename, mime, blob }: { id: number; url: string; filename: string; mime: string; blob: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [rot, setRot] = useState(0); // 0, 90, 180, 270
  const [flip, setFlip] = useState({ h: false, v: false });
  const [crop, setCrop] = useState<Box | null>(null);
  const [applied, setApplied] = useState<Box | null>(null);
  const [scale, setScale] = useState(100);
  const [ratio, setRatio] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const drag = useRef<{ mode: string; sx: number; sy: number; box: Box } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => setImg(i);
    i.onerror = () => setErr("The image couldn't be loaded for editing.");
    i.src = url;
  }, [url]);

  // Draws rotated/flipped source, then the applied crop, onto the canvas.
  const render = useCallback(() => {
    const c = canvas.current;
    if (!c || !img) return;
    const rotated = rot % 180 !== 0;
    const fw = rotated ? img.naturalHeight : img.naturalWidth;
    const fh = rotated ? img.naturalWidth : img.naturalHeight;
    const tmp = document.createElement("canvas");
    tmp.width = fw; tmp.height = fh;
    const t = tmp.getContext("2d")!;
    t.translate(fw / 2, fh / 2);
    t.rotate((rot * Math.PI) / 180);
    t.scale(flip.h ? -1 : 1, flip.v ? -1 : 1);
    t.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    const src = applied ?? { x: 0, y: 0, w: fw, h: fh };
    c.width = Math.round(src.w); c.height = Math.round(src.h);
    c.getContext("2d")!.drawImage(tmp, src.x, src.y, src.w, src.h, 0, 0, c.width, c.height);
    setSize({ w: c.width, h: c.height });
  }, [img, rot, flip, applied]);
  useEffect(render, [render]);

  const dims = () => ({ w: canvas.current?.width ?? 0, h: canvas.current?.height ?? 0 });
  const toCanvas = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const k = canvas.current!.width / r.width;
    return { x: (e.clientX - r.left) * k, y: (e.clientY - r.top) * k };
  };
  const clamp = (b: Box): Box => {
    const { w, h } = dims();
    const bw = Math.max(10, Math.min(b.w, w)), bh = Math.max(10, Math.min(b.h, h));
    return { x: Math.max(0, Math.min(b.x, w - bw)), y: Math.max(0, Math.min(b.y, h - bh)), w: bw, h: bh };
  };
  const ratioNum = ratio ? ratio.split(":").map(Number).reduce((a, b) => a / b) : 0;

  function onDown(e: React.PointerEvent) {
    const p = toCanvas(e);
    const handle = (e.target as HTMLElement).dataset.h;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (crop && (handle || (e.target as HTMLElement).classList.contains("crop-box"))) drag.current = { mode: handle ?? "move", sx: p.x, sy: p.y, box: crop };
    else { drag.current = { mode: "new", sx: p.x, sy: p.y, box: { x: p.x, y: p.y, w: 0, h: 0 } }; setCrop({ x: p.x, y: p.y, w: 0, h: 0 }); }
  }
  function onMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const p = toCanvas(e);
    const dx = p.x - d.sx, dy = p.y - d.sy;
    let b = { ...d.box };
    if (d.mode === "move") b = { ...b, x: b.x + dx, y: b.y + dy };
    else {
      const anchorX = d.mode === "new" ? d.sx : d.mode.includes("w") ? b.x + b.w : b.x;
      const anchorY = d.mode === "new" ? d.sy : d.mode.includes("n") ? b.y + b.h : b.y;
      let w = Math.abs(p.x - anchorX), h = Math.abs(p.y - anchorY);
      if (ratioNum) h = w / ratioNum;
      b = { x: p.x < anchorX ? anchorX - w : anchorX, y: p.y < anchorY ? anchorY - h : anchorY, w, h };
    }
    setCrop(clamp(b));
  }
  const onUp = () => { drag.current = null; };

  function applyCrop() {
    if (!crop || crop.w < 10) return;
    const base = applied ?? { x: 0, y: 0, ...dims() };
    setApplied({ x: base.x + crop.x, y: base.y + crop.y, w: crop.w, h: crop.h });
    setCrop(null);
  }
  const rotate = (deg: number) => { setApplied(null); setCrop(null); setRot((r) => (r + deg + 360) % 360); };
  const doFlip = (k: "h" | "v") => { setApplied(null); setCrop(null); setFlip((f) => ({ ...f, [k]: !f[k] })); };
  const reset = () => { setRot(0); setFlip({ h: false, v: false }); setApplied(null); setCrop(null); setScale(100); };

  async function save() {
    const c = canvas.current;
    if (!c) return;
    setBusy(true); setErr(null);
    try {
      let out = c;
      if (scale !== 100) {
        out = document.createElement("canvas");
        out.width = Math.round((c.width * scale) / 100); out.height = Math.round((c.height * scale) / 100);
        const ctx = out.getContext("2d")!;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(c, 0, 0, out.width, out.height);
      }
      const type = mime === "image/png" || mime === "image/webp" ? mime : "image/jpeg";
      const b = await new Promise<Blob | null>((r) => out.toBlob(r, type, 0.9));
      if (!b) throw new Error("Couldn't export the image (the file may be on a server that blocks editing).");
      const ext = type.split("/")[1].replace("jpeg", "jpg");
      const name = filename.replace(/\.[a-z0-9]+$/i, "") + `-edited-${Date.now().toString(36)}.${ext}`;
      const m = await uploadFile(new File([b], name, { type }), blob);
      window.location.href = m ? `/admin/media/${m.id}/?message=${encodeURIComponent("Edited image saved as a new file.")}` : "/admin/media/";
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  const disp = (v: number) => {
    const c = canvas.current;
    if (!c) return 0;
    return (v / c.width) * c.getBoundingClientRect().width;
  };
  const { w, h } = size;

  return (
    <div className="imgedit">
      <div className="imgedit-stage">
        {!img && !err && <p>Loading…</p>}
        <div className="wrapper" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} style={{ touchAction: "none", display: img ? undefined : "none" }}>
          <canvas ref={canvas} aria-label="Image being edited" />
          {crop && crop.w > 0 && (
            <div className="crop-box" style={{ left: disp(crop.x), top: disp(crop.y), width: disp(crop.w), height: disp(crop.h) }}>
              {["nw", "ne", "sw", "se"].map((k) => <i key={k} className={k} data-h={k} />)}
            </div>
          )}
        </div>
      </div>
      <div className="imgedit-tools">
        <div className="postbox"><div className="postbox-header"><h2>Edit image</h2></div>
          <div className="inside">
            <div className="btns">
              <button type="button" className="button" onClick={() => rotate(-90)}>⟲ Rotate left</button>
              <button type="button" className="button" onClick={() => rotate(90)}>⟳ Rotate right</button>
              <button type="button" className="button" onClick={() => doFlip("h")}>⇋ Flip horizontal</button>
              <button type="button" className="button" onClick={() => doFlip("v")}>⇵ Flip vertical</button>
            </div>
          </div>
        </div>
        <div className="postbox"><div className="postbox-header"><h2>Crop</h2></div>
          <div className="inside">
            <p className="description">Drag on the image to select an area.</p>
            <label>Aspect ratio{" "}
              <select value={ratio} onChange={(e) => setRatio(e.target.value)}>
                <option value="">Free</option><option value="1:1">1:1 (square)</option><option value="4:3">4:3</option><option value="3:2">3:2</option><option value="16:9">16:9</option><option value="1200:630">1200:630 (social)</option>
              </select>
            </label>
            {crop && crop.w > 0 && <p>Selection: {Math.round(crop.w)} × {Math.round(crop.h)}</p>}
            <div className="btns" style={{ marginTop: 8 }}>
              <button type="button" className="button" disabled={!crop || crop.w < 10} onClick={applyCrop}>Crop</button>
              <button type="button" className="button" disabled={!crop} onClick={() => setCrop(null)}>Clear selection</button>
            </div>
          </div>
        </div>
        <div className="postbox"><div className="postbox-header"><h2>Scale image</h2></div>
          <div className="inside">
            <label>Size: {scale}% <input type="range" min={10} max={100} value={scale} onChange={(e) => setScale(Number(e.target.value))} style={{ width: "100%" }} /></label>
            <p className="description">Result: {Math.round((w * scale) / 100)} × {Math.round((h * scale) / 100)} px</p>
          </div>
        </div>
        {err && <div className="notice notice-error"><p>{err}</p></div>}
        <div className="btns">
          <button type="button" className="button button-primary" disabled={busy || !img} onClick={save}>{busy ? "Saving…" : "Save as new image"}</button>
          <button type="button" className="button" onClick={reset}>Reset</button>
          <Link href={`/admin/media/${id}/`} className="button">Cancel</Link>
        </div>
      </div>
    </div>
  );
}
