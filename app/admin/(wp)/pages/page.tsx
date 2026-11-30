import EntriesScreen, { type ListParams } from "../../_components/EntriesScreen";

export const metadata = { title: "Pages" };

export default async function Page({ searchParams }: { searchParams: Promise<ListParams> }) {
  return <EntriesScreen type="page" params={await searchParams} />;
}
