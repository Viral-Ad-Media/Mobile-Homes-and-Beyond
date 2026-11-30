import TermsScreen from "../../_components/TermsScreen";

export const metadata = { title: "Categories" };

export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  return <TermsScreen tax="category" search={(await searchParams).s} />;
}
