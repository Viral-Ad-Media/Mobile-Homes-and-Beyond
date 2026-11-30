import { Entry } from "@/lib/content";

/** Post/page body. HTML is sanitised when it is imported or saved in /admin. */
export default function EntryBody({ entry, html }: { entry?: Pick<Entry, "html">; html?: string }) {
  return <div className="entry-content" dangerouslySetInnerHTML={{ __html: html ?? entry?.html ?? "" }} />;
}
