"use client";
import { useRef, useState } from "react";
import { uploadFile, type Uploaded } from "./upload";

type Item = { name: string; pct: number; error?: string };

export default function Uploader({ blob, onUploaded }: { blob: boolean; onUploaded?: (m: NonNullable<Uploaded>) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(0);

  async function handle(files: FileList | null) {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      const idx = next.current++;
      setItems((s) => [...s, { name: file.name, pct: 0 }]);
      const set = (patch: Partial<Item>) => setItems((s) => s.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
      try {
        const m = await uploadFile(file, blob, (pct) => set({ pct }));
        set({ pct: 100 });
        if (m) onUploaded?.(m);
      } catch (e) {
        set({ error: (e as Error).message });
      }
    }
  }

  return (
    <div>
      <div
        className={`uploader${drag ? " drag" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
      >
        <h2>Drop files to upload</h2>
        <p>or</p>
        <button type="button" className="button button-large" onClick={() => input.current?.click()}>Select Files</button>
        <input ref={input} type="file" multiple accept="image/*,video/*,application/pdf" hidden onChange={(e) => handle(e.target.files)} />
        <p className="description" style={{ marginTop: 16 }}>
          {blob ? "Maximum upload file size: 500 MB. Large files are sent in parts." : "Blob storage isn't connected: files are saved to this server's folder (works for local development only)."}
        </p>
      </div>
      {items.length > 0 && (
        <div className="upload-list">
          {items.map((it, i) => (
            <div key={i} className="row">
              <span>{it.name}{it.error && <strong style={{ color: "#d63638" }}> — {it.error}</strong>}</span>
              {!it.error && <div className="progress"><span style={{ width: `${it.pct}%` }} /></div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
