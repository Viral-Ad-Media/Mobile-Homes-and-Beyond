import TermEdit from "../../../_components/TermEdit";

export const metadata = { title: "Edit Tags" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <TermEdit tax="tag" slug={(await params).slug} />;
}
