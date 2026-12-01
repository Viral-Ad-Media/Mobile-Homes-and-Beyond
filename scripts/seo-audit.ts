/**
 * Score every post in content/site.json with the Rank Math-style analyzer.
 *   npx tsx scripts/seo-audit.ts            print a table
 *   npx tsx scripts/seo-audit.ts --write    also store seoScore in site.json
 *   npx tsx scripts/seo-audit.ts --detail <slug>
 */
import fs from "node:fs";
import path from "node:path";
import { analyzeSeo, parseKeywords } from "../lib/seo/analyze";

const file = path.join(process.cwd(), "content", "site.json");
const site = JSON.parse(fs.readFileSync(file, "utf8"));
const detail = process.argv.includes("--detail") ? process.argv[process.argv.indexOf("--detail") + 1] : null;
const posts = site.entries.filter((e: any) => e.type === "post" || e.focusKeyword);
for (const e of posts) {
  const others = site.entries
    .filter((o: any) => o.slug !== e.slug)
    .map((o: any) => parseKeywords(o.focusKeyword)[0]?.toLowerCase())
    .filter(Boolean);
  const r = analyzeSeo({ ...e, siteName: site.site.name, siteDomain: site.site.url, otherKeywords: others });
  e.seoScore = r.score;
  if (detail && detail !== e.slug) continue;
  const fails = r.tests.filter((t) => !t.pass).map((t) => t.id).join(",");
  console.log(`${String(r.score).padStart(3)}  ${e.slug.padEnd(48)} ${r.stats.words}w d=${r.stats.density}% int=${r.stats.internalLinks} ext=${r.stats.externalLinks}/${r.stats.dofollowExternal}  ${fails}`);
  if (detail) for (const t of r.tests) console.log(`   ${t.pass ? "✓" : t.partial ? "~" : "✗"} ${t.id} ${t.earned}/${t.weight} ${t.message}`);
}
if (process.argv.includes("--write")) fs.writeFileSync(file, JSON.stringify(site, null, 2) + "\n");
