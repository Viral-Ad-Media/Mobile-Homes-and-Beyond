import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canEditEntry } from "@/lib/admin/caps";
import { restoreRevision } from "@/lib/admin/actions/entries";
import { diffLines, htmlLines } from "@/lib/admin/diff";
import { getEntryById, listRevisions } from "@/lib/admin/queries";
import { timeAgo, wpDate } from "@/lib/admin/util";

export const metadata = { title: "Revisions" };

export default async function Revisions({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ revision?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const user = await requireUser("edit_posts");
  const entry = await getEntryById(Number(id));
  if (!entry) notFound();
  if (!canEditEntry(user.role, user.id, entry)) redirect("/admin/posts/?denied=1");
  const revs = await listRevisions(entry.id);
  if (!revs.length) {
    return (
      <div className="wrap">
        <h1>Revisions for “<Link href={`/admin/post/${entry.id}/`}>{entry.title}</Link>”</h1>
        <p>This {entry.type} has no earlier revisions yet. A revision is saved every time you update it.</p>
        <p><Link href={`/admin/post/${entry.id}/`}>← Return to editor</Link></p>
      </div>
    );
  }
  const selected = revs.find((r) => r.id === Number(sp.revision)) ?? revs[0];
  // Compare the chosen revision (left) with the current version (right).
  const rows = diffLines(htmlLines(selected.html), htmlLines(entry.html));
  const fieldDiffs: [string, string, string][] = [
    ["Title", selected.title, entry.title],
    ["SEO title", selected.seoTitle ?? "", entry.seoTitle ?? ""],
    ["Meta description", selected.seoDescription ?? "", entry.seoDescription ?? ""],
    ["Focus keyword", selected.focusKeyword ?? "", entry.focusKeyword ?? ""],
    ["Excerpt", selected.excerpt ?? "", entry.excerpt ?? ""],
  ];
  const changed = rows.filter((r) => r.op !== "same").length;

  return (
    <div className="wrap revisions">
      <h1>Compare Revisions of “<Link href={`/admin/post/${entry.id}/`}>{entry.title}</Link>”</h1>
      <p><Link href={`/admin/post/${entry.id}/`}>← Return to editor</Link></p>
      <div className="revisions-controls">
        <form method="get" className="rev-pick">
          <label htmlFor="revision"><strong>Compare</strong></label>
          <select id="revision" name="revision" defaultValue={selected.id}>
            {revs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.kind === "autosave" ? "Autosave" : "Revision"} by {r.authorName ?? "unknown"}, {wpDate(r.createdAt)} ({timeAgo(r.createdAt)})
              </option>
            ))}
          </select>
          <span>with the current version</span>
          <button className="button">Compare</button>
        </form>
        <form action={restoreRevision}>
          <input type="hidden" name="revision" value={selected.id} />
          <button className="button button-primary">Restore This {selected.kind === "autosave" ? "Autosave" : "Revision"}</button>
        </form>
      </div>
      <div className="rev-cols rev-head"><div>From: {selected.kind === "autosave" ? "Autosave" : "Revision"} · {wpDate(selected.createdAt)}</div><div>To: Current version · {wpDate(entry.updatedAt)}</div></div>
      {fieldDiffs.filter(([, a, b]) => a !== b).map(([label, a, b]) => (
        <div key={label} className="rev-field">
          <h3>{label}</h3>
          <div className="rev-cols"><div className="del">{a || <em>(empty)</em>}</div><div className="add">{b || <em>(empty)</em>}</div></div>
        </div>
      ))}
      <div className="rev-field">
        <h3>Content {changed === 0 && <span className="description">(no changes)</span>}</h3>
        <div className="rev-diff">
          {rows.map((r, i) =>
            r.op === "same" ? (
              <div key={i} className="rev-cols"><div>{r.text}</div><div>{r.text}</div></div>
            ) : r.op === "del" ? (
              <div key={i} className="rev-cols"><div className="del">{r.text}</div><div /></div>
            ) : (
              <div key={i} className="rev-cols"><div /><div className="add">{r.text}</div></div>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
