import Link from "next/link";
import LoginShell from "../LoginShell";
import ResetForm from "./ResetForm";

export const metadata = { title: "Reset Password" };
type Props = { searchParams: Promise<{ token?: string; error?: string }> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token, error } = await searchParams;
  return (
    <LoginShell nav={<Link href="/admin/login/">Log in</Link>}>
      {!token || error ? (
        <p className="login-message login-error">Your password reset link appears to be invalid or has expired. <Link href="/admin/lost-password/">Request a new link</Link>.</p>
      ) : (
        <>
          <p className="login-message">Enter your new password below (at least 10 characters).</p>
          <ResetForm token={token} />
        </>
      )}
    </LoginShell>
  );
}
