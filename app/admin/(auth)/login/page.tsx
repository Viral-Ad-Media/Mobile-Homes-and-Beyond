import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, hasAnyUser } from "@/lib/auth";
import LoginShell from "../LoginShell";
import LoginForm from "./LoginForm";

export const metadata = { title: "Log In" };
type Props = { searchParams: Promise<{ loggedout?: string; reset?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  if (await getSession()) redirect("/admin/");
  if (!(await hasAnyUser())) redirect("/admin/setup/");
  const { loggedout, reset } = await searchParams;
  return (
    <LoginShell nav={<Link href="/admin/lost-password/">Lost your password?</Link>}>
      {loggedout && <p className="login-message">You are now logged out.</p>}
      {reset && <p className="login-message">Your password has been reset. Log in with your new password.</p>}
      <LoginForm />
    </LoginShell>
  );
}
