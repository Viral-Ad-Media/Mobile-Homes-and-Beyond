"use client";
import Link from "next/link";
import { useState } from "react";
import Uploader from "./Uploader";

export default function NewMedia({ blob }: { blob: boolean }) {
  const [done, setDone] = useState<{ id: number; filename: string }[]>([]);
  return (
    <>
      <Uploader blob={blob} onUploaded={(m) => setDone((d) => [...d, { id: m.id, filename: m.filename }])} />
      {done.length > 0 && (
        <ul style={{ marginTop: 12 }}>
          {done.map((d) => <li key={d.id}>{d.filename} uploaded. <Link href={`/admin/media/${d.id}/`}>Edit</Link></li>)}
        </ul>
      )}
    </>
  );
}
