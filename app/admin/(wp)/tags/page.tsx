import TermsScreen from "../../_components/TermsScreen";

export const metadata = { title: "Tags" };

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  return <TermsScreen tax="tag" search={(await searchParams).s} />;
}
