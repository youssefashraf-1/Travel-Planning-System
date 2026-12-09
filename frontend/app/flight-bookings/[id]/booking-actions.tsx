"use client";

import { useRef, useState } from "react";
import { apiRequest } from "../../../lib/auth";
import type { FlightBooking } from "../../../lib/flight-booking";
import { money } from "../../../lib/money";
import { ApiError, readJson, refundLabel } from "../../../lib/payments";

/** FLT-23: downloads the PDF e-ticket with the owner's session. */
export function TicketButton({ booking }: { booking: FlightBooking }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function download() {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest(`/api/flight-bookings/${booking.id}/e-ticket`);
      if (!response.ok) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `e-ticket-${booking.reference ?? booking.id}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Could not download the e-ticket. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" onClick={download} disabled={busy}>{busy ? "Preparing e-ticket…" : "Download e-ticket (PDF)"}</button>
    {error && <p className="field-error" role="alert">{error}</p>}
  </>;
}

/**
 * FLT-26: shows the refund a cancellation would give now and cancels the
 * whole booking (both legs, one reference) after explicit confirmation.
 */
export function CancelPanel({ booking, onCancelled }: { booking: FlightBooking; onCancelled: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const quote = booking.cancellation;
  if (booking.status !== "confirmed" || !quote) return null;

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await readJson(await apiRequest(`/api/flight-bookings/${booking.id}/cancel`, "POST", { confirm: true }), "Could not cancel the booking.");
      dialog.current?.close();
      onCancelled();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not cancel the booking. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const refund = money(quote.refundMinorUnits, booking.currency);
  return <section className="notice" aria-labelledby="cancel-title">
    <h2 id="cancel-title">Cancel this booking</h2>
    {quote.allowed ? <>
      <p>Cancelling now refunds <strong>{quote.refundPercentage}%</strong> of the total: <strong>{refund}</strong>.</p>
      {booking.tripType === "round_trip" && <p>Both flights are cancelled together under reference {booking.reference}. The refund follows the outbound airline&apos;s cancellation tiers.</p>}
      <button type="button" className="danger-button" onClick={() => { setError(""); dialog.current?.showModal(); }}>Cancel booking</button>
    </> : <p>The outbound flight has departed, so this booking can no longer be cancelled.</p>}
    <dialog ref={dialog} aria-labelledby="cancel-confirm-title">
      <h2 id="cancel-confirm-title">Cancel booking {booking.reference}?</h2>
      <p>{booking.tripType === "round_trip" ? "Both flights will be cancelled" : "The flight will be cancelled"} and the seats released. You will get {quote.refundPercentage}% back ({refund}). This cannot be undone.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="account-actions">
        <button type="button" className="danger-button" onClick={cancel} disabled={busy}>{busy ? "Cancelling…" : "Yes, cancel booking"}</button>
        <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>Keep booking</button>
      </div>
    </dialog>
  </section>;
}

/** PAY-03: the refund status as the backend reports it. */
export function RefundStatus({ booking }: { booking: FlightBooking }) {
  if (!booking.refund) return booking.status === "cancelled" ? <p className="notice">No refund was due for this cancellation.</p> : null;
  const { refund } = booking;
  return <p className={`notice refund-${refund.status}`} role="status">
    <strong>{refundLabel[refund.status]}</strong> · {money(refund.amountMinorUnits, refund.currency)}
    {refund.status === "pending" && " · Stripe is processing it. Refresh to see the latest status."}
    {refund.status === "failed" && " · Stripe could not refund this payment. Contact support."}
  </p>;
}
