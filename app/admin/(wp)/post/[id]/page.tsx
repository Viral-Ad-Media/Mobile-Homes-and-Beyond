import { notFound } from "next/navigation";
import { getEntryById } from "@/lib/admin/queries";
import EditorScreen from "../../../_components/EditorScreen";

export const metadata = { title: "Edit" };

export default async function EditEntry({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ message?: string }> }) {
  const [{ id }, { message }] = await Promise.all([params, searchParams]);
  const entry = Number(id) ? await getEntryById(Number(id)) : null;
  if (!entry) notFound();
  return <EditorScreen type={entry.type as "post" | "page"} entry={entry} message={message} />;
}
