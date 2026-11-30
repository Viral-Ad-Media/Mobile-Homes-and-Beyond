"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function LostForm() {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    const email = String(new FormData(e.currentTarget).get("email"));
    // Always show the same message, whether or not the account exists.
    await authClient.requestPasswordReset({ email, redirectTo: "/admin/reset-password/" }).catch(() => {});
    setDone(true);
  }
  if (done) return <p className="login-message">Check your email for the confirmation link, then visit the login page.</p>;
  return (
    <form onSubmit={onSubmit}>
      <label>Email Address<input name="email" type="email" required autoFocus /></label>
      <button className="button-primary" disabled={busy}>{busy ? "Sending…" : "Get New Password"}</button>
    </form>
  );
}
