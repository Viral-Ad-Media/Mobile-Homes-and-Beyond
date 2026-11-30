import TermEdit from "../../../_components/TermEdit";

export const metadata = { title: "Edit Categories" };

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <TermEdit tax="category" slug={(await params).slug} />;
}
