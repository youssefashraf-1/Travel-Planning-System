"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiRequest, errorMessages } from "../../../lib/auth";
import { statusLabel, type FlightBooking } from "../../../lib/flight-booking";
import { loginPath } from "../../../lib/intent";
import { Checkout } from "../../_components/checkout";
import { CancelPanel, RefundStatus, TicketButton } from "./booking-actions";
import { BookingDetails } from "./booking-details";
import { FlightChange, SeatPicker } from "./booking-extras";

type Notice = { id: string; type: string; subjectId: string; title: string; message: string; createdAt: string };

function remaining(booking: FlightBooking | undefined) {
  if (booking?.status !== "pending_payment") return 0;
  return Math.max(0, Math.ceil((Date.parse(booking.holdExpiresAt) - Date.now()) / 1_000));
}

/**
 * One page for the whole booking life: seat hold and checkout while
 * Pending Payment (FLT-22, PAY-01), then confirmation with the reference,
 * notification and e-ticket (FLT-23), details (FLT-25), cancellation
 * (FLT-26) and refund status (PAY-03). Every state comes from NestJS, so
 * a refresh always shows the saved status.
 */
export function BookingView({ id }: { id: string }) {
  const router = useRouter();
  const [booking, setBooking] = useState<FlightBooking>();
  const [notice, setNotice] = useState<Notice>();
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const response = await apiRequest(`/api/flight-bookings/${id}`);
      if (signal?.aborted) return;
      if (response.status === 401) return router.replace(loginPath(`/flight-bookings/${id}`, true));
      if (!response.ok) {
        const message = (await errorMessages(response)).join(" ");
        setError(message || "Could not load this booking.");
        return;
      }
      const latest: FlightBooking = await response.json();
      if (signal?.aborted) return;
      setBooking(latest);
      setSeconds(remaining(latest));
    } catch {
      if (!signal?.aborted) setError("Could not load this booking. Try again.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [id, router]);

  const reload = useCallback(() => { void load(); }, [load]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Countdown to the end of the hold, then re-read the status (FLT-22).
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

  // GEN-01: the in-app notification about this booking, if there is one.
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

  const pending = booking?.status === "pending_payment" && seconds > 0;
  const confirmed = booking?.status === "confirmed" || booking?.status === "completed";
  const title = !booking ? "Flight booking"
    : pending ? "Complete your booking"
    : booking.status === "expired" ? "Seat hold expired"
    : booking.status === "confirmed" ? "Booking confirmed"
    : `Booking ${statusLabel[booking.status].toLowerCase()}`;

  return <section className="booking-panel">
    <p className="eyebrow"><Link href="/bookings/flights">My flight bookings</Link></p>
    <h1>{title}</h1>
    {error && <p className="notice" role="alert">{error}</p>}
    {!booking && loading && <p className="notice" role="status">Checking your booking…</p>}
    {pending && booking && <section className="notice hold-timer">
      <p>Pending payment · seats held for you</p>
      <p><strong role="timer" aria-label="Time remaining">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong> remaining</p>
      <p>Pay before <time dateTime={booking.holdExpiresAt}>{new Date(booking.holdExpiresAt).toLocaleTimeString()}</time>. After that the seats are released and the payment is cancelled.</p>
    </section>}
    {booking?.status === "pending_payment" && !pending && <p className="notice" role="status">Time is up. Checking the latest booking status…</p>}
    {booking?.status === "expired" && <p className="notice" role="status">The 10-minute hold ended before payment, so the seats were released and no payment was taken. <Link href="/flights">Search again</Link> to check current availability.</p>}
    {confirmed && booking && <section className="notice confirmation" aria-label="Booking reference">
      <p>Booking reference</p>
      <p className="reference">{booking.reference}</p>
      {notice && <p><strong>{notice.title}.</strong> {notice.message}</p>}
      <TicketButton booking={booking} />
    </section>}
    {booking?.status === "cancelled" && <>
      <p className="notice">Booking {booking.reference} was cancelled. {notice?.type === "booking_cancelled" && notice.message}</p>
      <RefundStatus booking={booking} />
    </>}
    {pending && booking && <Checkout type="flight" bookingId={booking.id} onDone={reload} />}
    {booking && <BookingDetails booking={booking} />}
    {booking && <SeatPicker key={booking.segments.map((s) => s.flightId).join()} booking={booking} onSaved={reload} />}
    {booking && <FlightChange booking={booking} onChanged={reload} />}
    {booking && <CancelPanel booking={booking} onCancelled={reload} />}
    <div className="account-actions">
      <button type="button" disabled={loading} onClick={reload}>Refresh booking status</button>
      <Link href="/bookings/flights">My flight bookings</Link>
      <Link href="/flights">Flight search</Link>
    </div>
  </section>;
}
