import type { Metadata, Viewport } from "next";
import "./fonts.css";
import "./globals.css";
import "./blocks.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SiteChrome from "@/components/SiteChrome";
import { BRAND_COLOR, SHARE_IMAGE } from "@/lib/brand";
import { getMenu, getSettings, siteInfo } from "@/lib/content";

export const viewport: Viewport = { themeColor: BRAND_COLOR };

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    metadataBase: new URL(siteInfo.url),
    title: { default: s.name, template: `%s | ${s.name}` },
    description: s.tagline,
    applicationName: s.name,
    openGraph: { siteName: s.name, type: "website", images: [SHARE_IMAGE] },
    twitter: { card: "summary_large_image", images: [SHARE_IMAGE.url] },
    robots: s.discourageSearch ? { index: false, follow: false } : undefined,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const menu = await getMenu("primary");
  return (
    <html lang="en">
      <body>
        <SiteChrome header={<Header menu={menu} />} footer={<Footer />}>
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
