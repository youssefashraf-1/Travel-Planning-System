"use client";

import { useState } from "react";
import { apiRequest, errorMessages } from "../../../lib/auth";

/** ACC-02 (optional): unverified travelers cannot book until they confirm their email. */
export function VerifyNotice() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  async function resend() {
    setBusy(true);
    try {
      const response = await apiRequest("/api/auth/resend-verification", "POST");
      setText(response.ok ? "We sent a new link. Older links no longer work." : (await errorMessages(response)).join(" ") || "Could not send a new link.");
    } catch {
      setText("Could not send a new link. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="notice" role="status">
    <p><strong>Verify your email address.</strong> Open the link we emailed you before booking flights or hotels.</p>
    <button type="button" onClick={resend} disabled={busy}>{busy ? "Sending…" : "Send a new link"}</button>
    {text && <p>{text}</p>}
  </div>;
}
