import Link from "next/link";
import { Icons } from "../_components/icons";

export default function LoginShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
  return (
    <div className="wplogin">
      <Link href="/" className="login-logo" aria-label="Back to the site">
        <span style={{ width: 84, height: 84, color: "#4d7a4d", display: "inline-flex" }}>{Icons.house}</span>
        <span>Mobile Homes and Beyond</span>
      </Link>
      {children}
      <div className="nav">
        {nav}
        <Link href="/">← Go to Mobile Homes and Beyond</Link>
      </div>
    </div>
  );
}
