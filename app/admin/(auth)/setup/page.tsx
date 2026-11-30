import { redirect } from "next/navigation";
import { hasAnyUser } from "@/lib/auth";
import LoginShell from "../LoginShell";
import SetupForm from "./SetupForm";

export const metadata = { title: "Set up" };

export default async function SetupPage() {
  if (await hasAnyUser()) redirect("/admin/login/");
  const configured = Boolean(process.env.ADMIN_EMAIL);
  return (
    <LoginShell>
      <p className="login-message">
        {configured ? <>Create the administrator account. This works once, for the email set in <code>ADMIN_EMAIL</code>.</> : <>Set the <code>ADMIN_EMAIL</code> environment variable to your email address and redeploy, then come back here.</>}
      </p>
      {configured && <SetupForm />}
    </LoginShell>
  );
}
