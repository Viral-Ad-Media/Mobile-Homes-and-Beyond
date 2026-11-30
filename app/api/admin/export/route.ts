import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { can } from "@/lib/admin/caps";
import { exportJson, exportWxr } from "@/lib/admin/transfer";
import { getSettings, siteInfo } from "@/lib/content";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "export")) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const p = new URL(request.url).searchParams;
  const content = (["post", "page"].includes(p.get("content") ?? "") ? p.get("content") : "all") as "all" | "post" | "page";
  const date = new Date().toISOString().slice(0, 10);
  if (p.get("format") === "wxr") {
    const s = await getSettings();
    return new NextResponse(await exportWxr(content, siteInfo.url, s.name), {
      headers: { "Content-Type": "application/xml; charset=utf-8", "Content-Disposition": `attachment; filename="mobilehomesandbeyond.wordpress.${date}.xml"` },
    });
  }
  return new NextResponse(JSON.stringify(await exportJson(content), null, 2), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="mobilehomesandbeyond-export-${date}.json"` },
  });
}
