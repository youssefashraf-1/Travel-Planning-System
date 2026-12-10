"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authRequest, errorMessages, validPassword } from "../../lib/auth";

/** ACC-07 (optional): sets a new password from the emailed link. */
export function ResetPassword({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  const [error, setError] = useState(token ? "" : "This link is incomplete. Request a new one.");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const newPassword = String(fields.get("newPassword") ?? "");
    if (!validPassword(newPassword)) return setError("Use 8–128 characters with at least one letter and one digit.");
    if (newPassword !== fields.get("confirmPassword")) return setError("The two passwords do not match.");
    setBusy(true);
    setError("");
    try {
      const response = await authRequest("reset-password", "POST", { token, newPassword });
      if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "This link is invalid, already used or expired.");
      setDone(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reset the password.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="auth-panel">
    <h1>Choose a new password</h1>
    {done ? <>
      <p className="notice" role="status">Your password was changed and you were signed out everywhere.</p>
      <p><Link className="booking-link" href="/login">Sign in</Link></p>
    </> : <form className="auth-form" onSubmit={submit} noValidate>
      <label className="auth-field">New password<input name="newPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} disabled={!token} /></label>
      <label className="auth-field">Repeat the new password<input name="confirmPassword" type="password" autoComplete="new-password" required disabled={!token} /></label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button disabled={busy || !token}>{busy ? "Saving…" : "Save new password"}</button>
      <Link href="/forgot-password">Request a new link</Link>
    </form>}
  </section>;
}
