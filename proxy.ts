import { NextResponse, type NextRequest } from "next/server";
import { countHit, findRedirect } from "@/lib/redirects";

// 1. Redirects managed in /admin/redirects (Rank Math-style Redirections).
// 2. WordPress-style URLs end in "/". Redirect /slug to /slug/ for pages, but
//    leave the API (Better Auth needs exact paths) and files alone.
export async function proxy(req: NextRequest) {
  const url = new URL(req.url);
  if (!url.pathname.startsWith("/admin")) {
    const rule = await findRedirect(url.pathname);
    if (rule) {
      void countHit(rule.id);
      if (rule.code === 410) return new NextResponse("Gone", { status: 410 });
      const to = new URL(rule.destination, url);
      if (to.href !== url.href) return NextResponse.redirect(to, rule.code as 301 | 302 | 307);
    }
  }
  if (url.pathname.endsWith("/") || /\.[a-z0-9]+$/i.test(url.pathname)) return NextResponse.next();
  url.pathname += "/";
  return NextResponse.redirect(url, 308);
}

export const config = {
  matcher: ["/((?!api/|_next/|wp-content/|uploads/|fonts/).*)"],
};
