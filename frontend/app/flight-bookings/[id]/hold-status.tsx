"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { errorMessages, withRenewal } from "../../../lib/auth";
import { legLabel, cabinLabel, type FlightHold } from "../../../lib/flight-booking";
import { loginPath } from "../../../lib/intent";

function remaining(booking: FlightHold | undefined) {
  if (booking?.status !== "pending_payment") return 0;
  return Math.max(0, Math.ceil((Date.parse(booking.holdExpiresAt) - Date.now()) / 1_000));
}

export function HoldStatus({ id }: { id: string }) {
  const router = useRouter();
  const [booking, setBooking] = useState<FlightHold>();
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError("");
    try {
      const response = await withRenewal(() => fetch(`/api/flight-bookings/${id}`, { cache: "no-store", signal }));
      if (signal?.aborted) return;
      if (response.status === 401) return router.replace(loginPath(`/flight-bookings/${id}`, true));
      if (!response.ok) {
        const message = (await errorMessages(response)).join(" ");
        setError(message || "Could not check your seat hold.");
        return;
      }
      const latest: FlightHold = await response.json();
      if (signal?.aborted) return;
      setBooking(latest);
      setSeconds(remaining(latest));
    } catch {
      if (!signal?.aborted) setError("Could not check your seat hold. Try again.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (booking?.status !== "pending_payment" || !remaining(booking)) return;
    const controller = new AbortController();
    const timer = window.setInterval(() => {
      const next = remaining(booking);
      setSeconds(next);
      if (!next) {
        window.clearInterval(timer);
        void load(controller.signal);
      }
    }, 250);
    return () => {
      window.clearInterval(timer);
      controller.abort();
    };
  }, [booking, load]);

  const pending = booking?.status === "pending_payment" && seconds > 0;
  return <section className="booking-panel">
    <h1>{pending ? "Seats held" : booking?.status === "expired" ? "Seat hold expired" : "Flight booking"}</h1>
    {error && <p className="notice" role="alert">{error}</p>}
    {!booking && loading && <p className="notice" role="status">Checking your booking…</p>}
    {pending && booking && <section className="notice">
      <p>Pending payment</p>
      <p><strong role="timer" aria-label="Time remaining">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong> remaining</p>
      <p>Hold expires at <time dateTime={booking.holdExpiresAt}>{new Date(booking.holdExpiresAt).toLocaleString()}</time>.</p>
      <p>The seat hold ends automatically if payment has not been completed by then.</p>
    </section>}
    {booking?.status === "pending_payment" && !pending && <p className="notice" role="status">Time is up. Check the latest booking status before continuing.</p>}
    {booking?.status === "expired" && <p className="notice" role="status">Your seats were released. Search again to check current availability.</p>}
    {booking && booking.status !== "pending_payment" && booking.status !== "expired" && <p className="notice">Booking status · {booking.status}</p>}
    {booking && <>
      <div className="flight-summary">{booking.segments.map((segment) => <section key={segment.leg} className="notice">
        <h2>{legLabel[segment.leg]} · {segment.airlineName} {segment.flightNumber}</h2>
        <p>{segment.departureAirport.iataCode} → {segment.arrivalAirport.iataCode}</p>
        <p>{cabinLabel(segment.cabinClass)} · {segment.seats} {segment.seats === 1 ? "seat" : "seats"}</p>
      </section>)}</div>
      <p><strong>Total · {new Intl.NumberFormat("en", { style: "currency", currency: booking.currency }).format(booking.totalMinorUnits / 100)}</strong></p>
    </>}
    <div className="account-actions">
      <button type="button" disabled={loading} onClick={() => void load()}>Refresh booking status</button>
      <Link href="/flights">Back to flight search</Link>
    </div>
  </section>;
}
