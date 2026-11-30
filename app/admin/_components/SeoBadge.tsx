import { bandOf, parseKeywords } from "@/lib/seo/analyze";

export default function SeoBadge({ score, keyword }: { score: number | null | undefined; keyword?: string }) {
  const kw = parseKeywords(keyword)[0];
  if (!kw || score == null) return <span className="rm-badge none" title="No focus keyword">N/A</span>;
  return (
    <span>
      <span className={`rm-badge ${bandOf(score)}`} title={`SEO score ${score}/100`}>{score} / 100</span>
      <span className="rm-kw">Keyword: {kw}</span>
    </span>
  );
}
