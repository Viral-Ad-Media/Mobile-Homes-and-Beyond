import EditorScreen from "../../../_components/EditorScreen";

export const metadata = { title: "Add New" };

export default async function NewEntry({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  return <EditorScreen type={type === "page" ? "page" : "post"} entry={null} />;
}
