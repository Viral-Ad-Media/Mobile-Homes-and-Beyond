"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function SetupForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const { error } = await authClient.signUp.email({
      name: String(f.get("name")),
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    setBusy(false);
    if (error) return setError(error.message || "Could not create the account.");
    window.location.href = "/admin/";
  }
  return (
    <>
      {error && <p className="login-message login-error">{error}</p>}
      <form onSubmit={onSubmit}>
        <label>Your name<input name="name" type="text" required /></label>
        <label>Email Address<input name="email" type="email" required /></label>
        <label>Password (10+ characters)<input name="password" type="password" minLength={10} autoComplete="new-password" required /></label>
        <button className="button-primary" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
      </form>
    </>
  );
}
