"use client";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export default function ResetForm({ token }: { token: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("password"));
    if (pw !== String(f.get("password2"))) return setError("The passwords don't match.");
    setBusy(true);
    const { error } = await authClient.resetPassword({ newPassword: pw, token });
    setBusy(false);
    if (error) return setError(error.message || "Could not reset the password.");
    window.location.href = "/admin/login/?reset=1";
  }
  return (
    <>
      {error && <p className="login-message login-error">{error}</p>}
      <form onSubmit={onSubmit}>
        <label>New password<input name="password" type="password" minLength={10} autoComplete="new-password" required /></label>
        <label>Confirm new password<input name="password2" type="password" minLength={10} autoComplete="new-password" required /></label>
        <button className="button-primary" disabled={busy}>{busy ? "Saving…" : "Save Password"}</button>
      </form>
    </>
  );
}
