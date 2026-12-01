import { notFound, permanentRedirect, redirect } from "next/navigation";
import ArticleSchema from "@/components/ArticleSchema";
import { findRedirect } from "@/lib/redirects";

// Redirects from Rank Math SEO → Redirections and the post's structured data both
// live in the segment layout, so the page file stays focused on design.
export default async function SlugLayout({ children, params }: { children: React.ReactNode; params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const rule = await findRedirect(`/${decodeURIComponent(slug)}/`);
  if (rule) {
    if (rule.code === 410) notFound();
    if (rule.code === 301) permanentRedirect(rule.destination);
    redirect(rule.destination);
  }
  return (
    <>
      <ArticleSchema slug={slug} />
      {children}
    </>
  );
}
