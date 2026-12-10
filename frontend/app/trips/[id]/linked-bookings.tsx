"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../../../lib/auth";
import type { FlightBookingList } from "../../../lib/flight-booking";
import { money } from "../../../lib/money";
import { tripRequest, type Day, type Trip } from "../../../lib/trips";
import { ConfirmButton } from "../../_components/confirm-button";

type Option = { type: "flight" | "hotel"; id: string; label: string };
type HotelItem = { id: string; reference?: string; status: string; hotel: { name: string }; checkInDate: string; checkOutDate: string };

async function myBookings(): Promise<Option[]> {
  const groups = ["upcoming", "past"];
  const [flights, hotels] = await Promise.all([
    Promise.all(groups.map((g) => apiRequest(`/api/flight-bookings?group=${g}`).then((r) => (r.ok ? r.json() as Promise<FlightBookingList> : { items: [] })))),
    Promise.all(groups.map((g) => apiRequest(`/api/hotel-bookings?group=${g}`).then((r) => (r.ok ? r.json() as Promise<{ items: HotelItem[] }> : { items: [] })))),
  ]);
  const ok = (status: string) => status === "confirmed" || status === "completed";
  return [
    ...flights.flatMap((list) => list.items).filter((b) => ok(b.status)).map((b) => ({
      type: "flight" as const, id: b.id,
      label: `Flight ${b.reference ?? ""} · ${b.segments.map((s) => `${s.departureAirport.iataCode}→${s.arrivalAirport.iataCode} ${s.departureLocalDateTime.slice(0, 10)}`).join(", ")}`,
    })),
    ...hotels.flatMap((list) => list.items).filter((b) => ok(b.status)).map((b) => ({
      type: "hotel" as const, id: b.id, label: `Hotel ${b.reference ?? ""} · ${b.hotel.name} · ${b.checkInDate} to ${b.checkOutDate}`,
    })),
  ];
}

/** ITN-27 (optional): attach a confirmed booking to a day so it feeds the budget. */
export function BookingLinker({ trip, onTrip }: { trip: Trip; onTrip: (trip: Trip) => void }) {
  const [options, setOptions] = useState<Option[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const linked = new Set(trip.days.flatMap((day) => (day.linkedBookings ?? []).map((l) => l.bookingId)));

  useEffect(() => { myBookings().then(setOptions).catch(() => setOptions([])); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const choice = options?.find((o) => `${o.type}:${o.id}` === fields.get("booking"));
    const dayId = String(fields.get("dayId") ?? "");
    if (!choice) return setError("Choose a booking.");
    setBusy(true);
    setError("");
    try {
      onTrip(await tripRequest<Trip>(`/api/itineraries/${trip.id}/bookings`, "POST", { bookingType: choice.type, bookingId: choice.id, ...(dayId ? { dayId } : {}) }));
    } catch (caught) {
      const text = caught instanceof Error ? caught.message : "Could not link the booking.";
      setError(text.replace("Send dayId to choose one.", "Choose a day for it above.").replace("this itinerary", "this trip"));
    } finally {
      setBusy(false);
    }
  }

  const available = options?.filter((o) => !linked.has(o.id));
  return <section className="notice" aria-labelledby="link-title">
    <h2 id="link-title">Your bookings</h2>
    <p className="muted">Link a confirmed booking to a day: flights count as transport and hotels as accommodation in the budget.</p>
    {!options ? <p role="status">Loading your bookings…</p> : available?.length === 0
      ? <p className="muted">No confirmed bookings to link. <Link href="/flights">Book a flight</Link> or <Link href="/hotels">a hotel</Link>.</p>
      : <form className="auth-form" onSubmit={submit}>
        <label className="auth-field">Booking<select name="booking" defaultValue="">
          <option value="" disabled>Choose a booking</option>
          {available?.map((o) => <option key={o.id} value={`${o.type}:${o.id}`}>{o.label}</option>)}
        </select></label>
        <label className="auth-field">Day<select name="dayId" defaultValue="">
          <option value="">The booking&apos;s own date</option>
          {trip.days.map((d) => <option key={d.id} value={d.id}>Day {d.number} · {d.date}</option>)}
        </select></label>
        {error && <p className="field-error" role="alert">{error}</p>}
        <button disabled={busy}>{busy ? "Linking…" : "Link booking"}</button>
      </form>}
  </section>;
}

/** The bookings linked to one day, with unlink. */
export function DayBookings({ trip, day, onTrip }: { trip: Trip; day: Day; onTrip: (trip: Trip) => void }) {
  const links = day.linkedBookings ?? [];
  if (!links.length) return null;
  return <ul className="plain-list linked-bookings">{links.map((l) => <li key={l.id}>
    <Link href={`/${l.bookingType}-bookings/${l.bookingId}`}>{l.title}</Link>{l.reference && ` · ${l.reference}`} · {money(l.amountMinorUnits, l.currency)}
    {!l.countsInBudget && <span className="badge status-suspended"> {l.status}: not counted</span>}
    {" "}<ConfirmButton label="Unlink" title="Unlink this booking?" confirmLabel="Yes, unlink" message="The booking itself is not changed; it just stops counting in this trip's budget."
      onConfirm={async () => onTrip(await tripRequest<Trip>(`/api/itineraries/${trip.id}/bookings/${l.id}`, "DELETE"))} />
  </li>)}</ul>;
}
