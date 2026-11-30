import Link from "next/link";
import { emailConfigured } from "@/lib/email";
import LoginShell from "../LoginShell";
import LostForm from "./LostForm";

export const metadata = { title: "Lost Password" };

export default function LostPasswordPage() {
  return (
    <LoginShell nav={<Link href="/admin/login/">Log in</Link>}>
      <p className="login-message">Please enter your email address. You will receive an email message with a link to create a new password.</p>
      {!emailConfigured() && (
        <p className="login-message login-error">
          Email sending is not set up yet (RESEND_API_KEY and EMAIL_FROM), so reset links can&apos;t be delivered. An administrator can set a new password for you under Users.
        </p>
      )}
      <LostForm />
    </LoginShell>
  );
}
