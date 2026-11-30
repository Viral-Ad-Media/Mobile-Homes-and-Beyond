import type { Metadata } from "next";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s ‹ Mobile Homes and Beyond — Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
