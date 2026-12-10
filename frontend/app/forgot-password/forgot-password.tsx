"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authRequest, errorMessages } from "../../lib/auth";

/** ACC-07 (optional): asks for a reset link without revealing whether the email has an account. */
export function ForgotPassword() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    setBusy(true);
    setError("");
    try {
      const response = await authRequest("forgot-password", "POST", { email });
      if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "Could not send the link. Try again.");
      setSent(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not send the link. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="auth-panel">
    <h1>Forgot your password?</h1>
    {sent ? <>
      <p className="notice" role="status">If this email belongs to an active account, we sent a reset link. It works once and expires in 30 minutes.</p>
      <p><Link href="/login">Back to sign in</Link></p>
    </> : <form className="auth-form" onSubmit={submit} noValidate>
      <p>Enter your email and we will send you a link to choose a new password.</p>
      <label className="auth-field">Email address<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
      <Link href="/login">Back to sign in</Link>
    </form>}
  </section>;
}
