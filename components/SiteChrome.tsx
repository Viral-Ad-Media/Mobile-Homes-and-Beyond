"use client";
import { usePathname } from "next/navigation";

/** Public header/footer; hidden inside /admin, which has its own WordPress-style chrome. */
export default function SiteChrome({ header, footer, children }: { header: React.ReactNode; footer: React.ReactNode; children: React.ReactNode }) {
  const admin = usePathname()?.startsWith("/admin");
  if (admin) return <>{children}</>;
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      {header}
      <main id="main">{children}</main>
      {footer}
    </>
  );
}
