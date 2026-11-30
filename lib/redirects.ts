/**
 * Redirects managed in /admin/redirects. Read by proxy.ts on each request from
 * a per-instance cache (refreshed every 60 s, or right away after a change on
 * this instance). Kept free of "server-only" so the proxy can import it.
 */
type Rule = { id: number; source: string; destination: string; code: number };

let cache: { at: number; rules: Map<string, Rule> } | null = null;
const TTL = 60_000;

type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
let q: Query | null = null;

async function query(): Promise<Query | null> {
  const url = process.env.DATABASE_URL;
  if (!url) return null;
  if (q) return q;
  if (/\.neon\.tech/.test(url)) {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    q = (text, params = []) => sql.query(text, params) as Promise<Record<string, unknown>[]>;
  } else {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: url, max: 2 });
    q = async (text, params = []) => (await pool.query(text, params)).rows;
  }
  return q;
}

export function clearRedirectCache() {
  cache = null;
}

export async function findRedirect(pathname: string): Promise<Rule | null> {
  try {
    if (!cache || Date.now() - cache.at > TTL) {
      const run = await query();
      if (!run) return null;
      const rows = (await run("SELECT id, source, destination, code FROM redirects")) as unknown as Rule[];
      cache = { at: Date.now(), rules: new Map(rows.map((r) => [r.source, r])) };
    }
    const key = (pathname.endsWith("/") || /\.[a-z0-9]+$/i.test(pathname) ? pathname : pathname + "/").toLowerCase();
    return cache.rules.get(key) ?? null;
  } catch {
    return null; // table missing or DB down: never break the site over redirects
  }
}

export async function countHit(id: number) {
  try {
    const run = await query();
    await run?.("UPDATE redirects SET hits = hits + 1, last_hit_at = now() WHERE id = $1", [id]);
  } catch {}
}
