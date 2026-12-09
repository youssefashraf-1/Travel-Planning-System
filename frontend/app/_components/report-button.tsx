"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { apiRequest, errorMessages } from "../../lib/auth";
import { loginPath } from "../../lib/intent";

export type ReportTarget = "post" | "comment" | "review" | "itinerary";

/** GEN-09: report visible content once per item, with a reason. */
export function ReportButton({ type, id, returnTo }: { type: ReportTarget; id: string; returnTo: string }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!reason.trim()) return setError("Tell us what is wrong.");
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest("/api/reports", "POST", { targetType: type, targetId: id, reason: reason.trim() });
      if (response.status === 401) return router.push(loginPath(returnTo));
      if (response.status === 409) {
        setDone("You already reported this.");
        dialog.current?.close();
        return;
      }
      if (!response.ok) throw new Error((await errorMessages(response)).join(" "));
      setDone("Thanks. An administrator will review it.");
      dialog.current?.close();
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : "Could not send the report.");
    } finally {
      setBusy(false);
    }
  }

  if (done) return <span className="muted report-done" role="status">{done}</span>;
  return <>
    <button type="button" className="link-button report-link" onClick={() => { setError(""); dialog.current?.showModal(); }}>Report</button>
    <dialog ref={dialog} aria-label={`Report this ${type}`}>
      <form className="auth-form" onSubmit={send}>
        <h2>Report this {type}</h2>
        <label className="auth-field">Reason<textarea rows={4} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} required /></label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="account-actions">
          <button type="submit" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
          <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>Cancel</button>
        </div>
      </form>
    </dialog>
  </>;
}
