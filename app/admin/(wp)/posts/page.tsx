import EntriesScreen, { type ListParams } from "../../_components/EntriesScreen";

export const metadata = { title: "Posts" };

export default async function Page({ searchParams }: { searchParams: Promise<ListParams> }) {
  return <EntriesScreen type="post" params={await searchParams} />;
}
