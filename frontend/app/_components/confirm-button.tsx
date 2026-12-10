"use client";

import { useRef, useState } from "react";

/** GEN-03: a destructive action that asks first in a dialog. */
export function ConfirmButton({ label, title, message, confirmLabel = "Yes, delete", onConfirm, className = "link-button danger-link" }: {
  label: string;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => Promise<void>;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
      dialog.current?.close();
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : "That did not work. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className={className} onClick={() => { setError(""); dialog.current?.showModal(); cancel.current?.focus(); }}>{label}</button>
    <dialog ref={dialog} aria-label={title}>
      <h2>{title}</h2>
      <p>{message}</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="account-actions">
        <button type="button" className="danger-button" onClick={confirm} disabled={busy}>{busy ? "Working…" : confirmLabel}</button>
        <button type="button" ref={cancel} onClick={() => dialog.current?.close()} disabled={busy}>Cancel</button>
      </div>
    </dialog>
  </>;
}
