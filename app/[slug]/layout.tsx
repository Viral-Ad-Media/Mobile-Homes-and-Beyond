import ArticleSchema from "@/components/ArticleSchema";

// Structured data lives in the segment layout so the page file stays focused on design.
export default async function SlugLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <>
      <ArticleSchema slug={slug} />
      {children}
    </>
  );
}
