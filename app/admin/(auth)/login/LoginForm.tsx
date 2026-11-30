"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const { error } = await authClient.signIn.email({
      email: String(f.get("email")),
      password: String(f.get("password")),
      rememberMe: f.get("remember") === "on",
    });
    if (error) {
      setBusy(false);
      return setError(error.message || "The email or password is incorrect.");
    }
    window.location.href = "/admin/";
  }
  return (
    <>
      {error && <p className="login-message login-error"><strong>Error:</strong> {error}</p>}
      <form onSubmit={onSubmit}>
        <label>Email Address<input name="email" type="email" autoComplete="username" required autoFocus /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <div className="forgetmenot">
          <label style={{ display: "flex", gap: 4, alignItems: "center" }}><input type="checkbox" name="remember" defaultChecked /> Remember Me</label>
          <button className="button-primary" disabled={busy}>{busy ? "Logging in…" : "Log In"}</button>
        </div>
      </form>
    </>
  );
}
