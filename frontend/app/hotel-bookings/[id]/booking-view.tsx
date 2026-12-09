"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, errorMessages } from "../../../lib/auth";
import { statusLabel } from "../../../lib/flight-booking";
import type { HotelBooking } from "../../../lib/hotels";
import { loginPath } from "../../../lib/intent";
import { money } from "../../../lib/money";
import { ApiError, readJson, refundLabel } from "../../../lib/payments";
import { Checkout } from "../../_components/checkout";
import { ReviewPanel } from "./review-panel";

type Notice = { type: string; subjectId: string; title: string; message: string };

function remaining(booking: HotelBooking | undefined) {
  if (booking?.status !== "pending_payment") return 0;
  return Math.max(0, Math.ceil((Date.parse(booking.holdExpiresAt) - Date.now()) / 1_000));
}

/** HTL-18 to HTL-21, PAY-01 to PAY-03: one page for the whole reservation life. */
export function HotelBookingView({ id }: { id: string }) {
  const router = useRouter();
  const [booking, setBooking] = useState<HotelBooking>();
  const [notice, setNotice] = useState<Notice>();
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest(`/api/hotel-bookings/${id}`);
      if (response.status === 401) return router.replace(loginPath(`/hotel-bookings/${id}`, true));
      if (!response.ok) {
        setError((await errorMessages(response)).join(" ") || "Could not load this reservation.");
        return;
      }
      const latest: HotelBooking = await response.json();
      setBooking(latest);
      setSeconds(remaining(latest));
    } catch {
      setError("Could not load this reservation. Try again.");
    } finally {
      setLoading(false);
    }
  }, [id, router]);
  const reload = useCallback(() => { void load(); }, [load]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (booking?.status !== "pending_payment" || !remaining(booking)) return;
    const timer = window.setInterval(() => {
      const next = remaining(booking);
      setSeconds(next);
      if (!next) {
        window.clearInterval(timer);
        void load();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [booking, load]);

  const status = booking?.status;
  useEffect(() => {
    if (!status || status === "pending_payment" || status === "expired") return;
    let active = true;
    apiRequest("/api/notifications").then(async (response) => {
      if (!response.ok || !active) return;
      const { items }: { items: Notice[] } = await response.json();
      if (active) setNotice(items.find((item) => item.subjectId === id));
    }).catch(() => undefined);
    return () => { active = false; };
  }, [id, status]);

  // Scroll to the review form when opened from a "review your stay" link.
  useEffect(() => {
    if (booking && window.location.hash === "#review") document.getElementById("review")?.scrollIntoView();
  }, [booking]);

  const pending = booking?.status === "pending_payment" && seconds > 0;
  const title = !booking ? "Hotel reservation"
    : pending ? "Complete your reservation"
    : booking.status === "expired" ? "Room hold expired"
    : booking.status === "confirmed" ? "Reservation confirmed"
    : `Reservation ${statusLabel[booking.status].toLowerCase()}`;

  return <section className="booking-panel">
    <p className="eyebrow"><Link href="/bookings/hotels">My hotel reservations</Link></p>
    <h1>{title}</h1>
    {error && <p className="notice" role="alert">{error}</p>}
    {!booking && loading && <p className="notice" role="status">Checking your reservation…</p>}
    {pending && booking && <section className="notice hold-timer">
      <p>Pending payment · {booking.rooms.length} {booking.rooms.length === 1 ? "room" : "rooms"} held for you</p>
      <p><strong role="timer" aria-label="Time remaining">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong> remaining</p>
      <p>Pay before <time dateTime={booking.holdExpiresAt}>{new Date(booking.holdExpiresAt).toLocaleTimeString()}</time>. After that the rooms are released and the payment is cancelled.</p>
    </section>}
    {booking?.status === "pending_payment" && !pending && <p className="notice" role="status">Time is up. Checking the latest status…</p>}
    {booking?.status === "expired" && <p className="notice" role="status">The 10-minute hold ended before payment, so the rooms were released and no payment was taken. <Link href={`/hotels/${booking.hotel.id}?checkIn=${booking.checkInDate}&checkOut=${booking.checkOutDate}`}>Check the hotel again</Link>.</p>}
    {(booking?.status === "confirmed" || booking?.status === "completed") && <section className="notice confirmation" aria-label="Reservation reference">
      <p>Reservation reference</p>
      <p className="reference">{booking.reference}</p>
      {notice && <p><strong>{notice.title}.</strong> {notice.message}</p>}
    </section>}
    {booking?.status === "cancelled" && <>
      <p className="notice">Reservation {booking.reference} was cancelled.</p>
      {booking.refund
        ? <p className={`notice refund-${booking.refund.status}`} role="status"><strong>{refundLabel[booking.refund.status]}</strong> · {money(booking.refund.amountMinorUnits, booking.refund.currency)}{booking.refund.status === "pending" && " · Stripe is processing it. Refresh to see the latest status."}</p>
        : <p className="notice">No refund was due for this cancellation.</p>}
    </>}
    {pending && booking && <Checkout type="hotel" bookingId={booking.id} onDone={reload} />}
    {booking && <ReservationDetails booking={booking} />}
    {booking?.status === "completed" && <ReviewPanel booking={booking} onChanged={reload} />}
    {booking && <CancelReservation booking={booking} onCancelled={reload} />}
    <div className="account-actions">
      <button type="button" disabled={loading} onClick={reload}>Refresh status</button>
      <Link href="/bookings/hotels">My hotel reservations</Link>
      <Link href="/hotels">Hotel search</Link>
    </div>
  </section>;
}

function ReservationDetails({ booking }: { booking: HotelBooking }) {
  const price = (minor: number) => money(minor, booking.currency);
  return <>
    <section className="notice">
      <h2><Link href={`/hotels/${booking.hotel.id}`}>{booking.hotel.name}</Link></h2>
      <p>{booking.hotel.address} · {booking.hotel.cityName}</p>
      <p>Check-in <strong>{booking.checkInDate}</strong> from {booking.checkInTime} · check-out <strong>{booking.checkOutDate}</strong> by {booking.checkOutTime} ({booking.hotel.timeZone} time) · {booking.nights} {booking.nights === 1 ? "night" : "nights"}</p>
    </section>
    <h2>Rooms</h2>
    {booking.rooms.map((room) => <section className="notice" key={room.roomId}>
      <h3>Room {room.label}</h3>
      <p>{room.adults} {room.adults === 1 ? "adult" : "adults"}{room.childAges.length > 0 && `, ${room.childAges.length} ${room.childAges.length === 1 ? "child" : "children"} (${room.childAges.length === 1 ? "age" : "ages"} ${room.childAges.join(", ")})`} · sleeps {room.maxOccupancy}</p>
      <p>{price(room.nightlyPriceMinorUnits)} per night · {price(room.stayPriceMinorUnits)} for the stay</p>
    </section>)}
    <section className="notice" aria-label="Price summary">
      <dl className="booking-totals">
        <dt>Status</dt><dd>{statusLabel[booking.status]}</dd>
        <dt>Guests</dt><dd>{booking.guests}</dd>
        <dt><strong>Total</strong></dt><dd><strong>{price(booking.totalMinorUnits)}</strong></dd>
      </dl>
    </section>
  </>;
}

/** HTL-21: refund preview and whole-reservation cancellation before check-in. */
function CancelReservation({ booking, onCancelled }: { booking: HotelBooking; onCancelled: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const quote = booking.cancellation;
  if (booking.status !== "confirmed" || !quote) return null;

  async function cancel() {
    setBusy(true);
    setError("");
    try {
      await readJson(await apiRequest(`/api/hotel-bookings/${booking.id}/cancel`, "POST", { confirm: true }), "Could not cancel the reservation.");
      dialog.current?.close();
      onCancelled();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not cancel the reservation. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const refund = money(quote.refundMinorUnits, booking.currency);
  return <section className="notice" aria-labelledby="cancel-title">
    <h2 id="cancel-title">Cancel this reservation</h2>
    {quote.allowed ? <>
      <p>Cancelling now refunds <strong>{quote.refundPercentage}%</strong>: <strong>{refund}</strong>. {booking.rooms.length === 1 ? "The room is" : booking.rooms.length === 2 ? "Both rooms are" : `All ${booking.rooms.length} rooms are`} cancelled together.</p>
      <button type="button" className="danger-button" onClick={() => { setError(""); dialog.current?.showModal(); }}>Cancel reservation</button>
    </> : <p>Check-in has started, so this reservation can no longer be cancelled.</p>}
    <dialog ref={dialog} aria-labelledby="cancel-confirm-title">
      <h2 id="cancel-confirm-title">Cancel reservation {booking.reference}?</h2>
      <p>All rooms will be released. You will get {quote.refundPercentage}% back ({refund}). This cannot be undone.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="account-actions">
        <button type="button" className="danger-button" onClick={cancel} disabled={busy}>{busy ? "Cancelling…" : "Yes, cancel reservation"}</button>
        <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>Keep reservation</button>
      </div>
    </dialog>
  </section>;
}
