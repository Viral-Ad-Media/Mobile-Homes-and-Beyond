import "server-only";
import { eq } from "drizzle-orm";
import { db, hasDatabase, schema } from "@/lib/db";

/**
 * Redirects managed in Rank Math SEO → Redirections. They are applied in
 * app/[slug]/layout.tsx when a page is rendered, not in a Proxy, so cached
 * pages never run a function (see the CPU notes in next.config.ts). Saving or
 * deleting a redirect revalidates its source URL so the change shows at once.
 */
export type Rule = { id: number; source: string; destination: string; code: number };

export async function findRedirect(pathname: string): Promise<Rule | null> {
  if (!hasDatabase()) return null;
  const key = (pathname.endsWith("/") || /\.[a-z0-9]+$/i.test(pathname) ? pathname : pathname + "/").toLowerCase();
  try {
    const [r] = await db()
      .select({ id: schema.redirects.id, source: schema.redirects.source, destination: schema.redirects.destination, code: schema.redirects.code })
      .from(schema.redirects)
      .where(eq(schema.redirects.source, key));
    return r ?? null;
  } catch {
    return null; // table missing or DB down: never break the site over redirects
  }
}
