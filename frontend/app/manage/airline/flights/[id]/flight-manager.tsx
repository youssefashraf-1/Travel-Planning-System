"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { withRenewal } from "../../../../../lib/auth";
import type { Airport } from "../../../../../lib/backend";
import { cabinOptions } from "../../../../../lib/flight-search";
import { money } from "../../../../../lib/money";
import { manage, useModerator } from "../../../../../lib/moderator";
import { toMinor } from "../../../../../lib/trips";
import { ConfirmButton } from "../../../../_components/confirm-button";
import { statusNames, type ManagedCabin, type ManagedFlight } from "../../types";

type Bookings = {
  items: { bookingId: string; reference: string; status: string; cabinClass: string; seats: number; passengers: { fullName: string; type: string; seats: number }[] }[];
  inventory: { cabinClass: string; totalSeats: number; bookedSeats: number; heldSeats: number; seatsRemaining: number }[];
  page: number; totalPages: number; totalItems: number;
};
const cabinName = (value: string) => cabinOptions.find(([key]) => key === value)?.[1] ?? value;

/** FLT-04, FLT-05: one cabin's fare, capacity and free baggage. */
function CabinRow({ flight, cabin, onSaved }: { flight: ManagedFlight; cabin: ManagedCabin; onSaved: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [price, setPrice] = useState((cabin.priceMinorUnits / 100).toFixed(2));
  const [seats, setSeats] = useState(String(cabin.totalSeats));
  const [bags, setBags] = useState(String(cabin.freeBagCount));
  const [weight, setWeight] = useState(String(cabin.maxBagWeightKg));
  const [error, setError] = useState("");
  const taken = cabin.bookedSeats + cabin.heldSeats;

  async function save(event: FormEvent) {
    event.preventDefault();
    const minor = toMinor(price, "EGP");
    const total = Number(seats);
    if (!minor || minor < 1) return setError("The fare must be positive.");
    if (!Number.isInteger(total) || total < 1) return setError("Capacity must be a positive whole number.");
    if (total < taken) return setError(`Capacity cannot go below the ${taken} seats already booked or held.`);
    if (!Number.isInteger(Number(bags)) || Number(bags) < 0 || !Number.isInteger(Number(weight)) || Number(weight) < 1) return setError("Free bags must be 0 or more and the bag weight positive.");
    try {
      await manage(`/api/flights/${flight.id}/cabins/${cabin.id}`, "PATCH", { priceMinorUnits: minor, totalSeats: total, freeBagCount: Number(bags), maxBagWeightKg: Number(weight) });
      setEditing(false); setError(""); await onSaved();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not save the cabin."); }
  }

  return <tr>
    <td data-label="Cabin">{cabinName(cabin.cabinClass)}</td>
    {editing ? <td colSpan={4}><form className="booking-grid" onSubmit={save}>
      <label className="auth-field">Fare (EGP)<input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
      <label className="auth-field">Seats<input type="number" min={Math.max(1, taken)} value={seats} onChange={(e) => setSeats(e.target.value)} /></label>
      <label className="auth-field">Free bags<input type="number" min="0" value={bags} onChange={(e) => setBags(e.target.value)} /></label>
      <label className="auth-field">Max kg per bag<input type="number" min="1" value={weight} onChange={(e) => setWeight(e.target.value)} /></label>
      {error && <p className="field-error wide" role="alert">{error}</p>}
      <p className="muted wide">Existing bookings keep the fare they paid.</p>
      <div className="account-actions wide"><button type="submit">Save cabin</button><button type="button" onClick={() => setEditing(false)}>Cancel</button></div>
    </form></td> : <>
      <td data-label="Fare">{money(cabin.priceMinorUnits)}</td>
      <td data-label="Seats">{cabin.remainingSeats} left of {cabin.totalSeats} ({cabin.bookedSeats} booked, {cabin.heldSeats} held)</td>
      <td data-label="Baggage">{cabin.freeBagCount} × {cabin.maxBagWeightKg} kg</td>
      <td>{flight.status === "scheduled" && <button type="button" className="link-button" onClick={() => setEditing(true)}>Edit</button>}</td>
    </>}
  </tr>;
}

export function FlightManager({ id, airports }: { id: string; airports: Airport[] }) {
  const { providerId, error: accountError } = useModerator("airline_moderator", `/manage/airline/flights/${id}`);
  const [flight, setFlight] = useState<ManagedFlight>();
  const [bookings, setBookings] = useState<Bookings>();
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [schedule, setSchedule] = useState({ from: "", to: "", departure: "", arrival: "" });
  const [newCabin, setNewCabin] = useState({ cabinClass: "", price: "", seats: "", bags: "1", weight: "23" });
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!providerId) return;
    try {
      const loaded = await manage<ManagedFlight>(`/api/airlines/${providerId}/flights/${id}`);
      setFlight(loaded);
      setSchedule({ from: loaded.departureAirport.id, to: loaded.arrivalAirport.id, departure: loaded.departureLocalDateTime, arrival: loaded.arrivalLocalDateTime });
      setBookings(await manage<Bookings>(`/api/flights/${id}/bookings?page=${page}${filter ? `&status=${filter}` : ""}`));
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load the flight."); }
  }, [providerId, id, page, filter]);
  useEffect(() => { void load(); }, [load]);

  const act = async (work: () => Promise<unknown>, done: string) => {
    setError(""); setMessage("");
    try { await work(); await load(); setMessage(done); } catch (caught) { setError(caught instanceof Error ? caught.message : "That did not work."); }
  };

  function saveSchedule(event: FormEvent) {
    event.preventDefault();
    if (schedule.from === schedule.to) return setError("Choose two different airports.");
    const body: Record<string, string> = { departureLocalDateTime: schedule.departure, arrivalLocalDateTime: schedule.arrival };
    if (!flight?.hasBookings) Object.assign(body, { departureAirportId: schedule.from, arrivalAirportId: schedule.to });
    void act(() => manage(`/api/flights/${id}`, "PATCH", body), "Schedule saved. Travelers with bookings are notified of time changes.");
  }

  function addCabin(event: FormEvent) {
    event.preventDefault();
    const price = toMinor(newCabin.price, "EGP");
    if (!newCabin.cabinClass) return setError("Choose a cabin class.");
    if (!price || price < 1 || !(Number(newCabin.seats) >= 1)) return setError("Enter a positive fare and number of seats.");
    void act(() => manage(`/api/flights/${id}/cabins`, "POST", {
      cabinClass: newCabin.cabinClass, priceMinorUnits: price, totalSeats: Number(newCabin.seats), freeBagCount: Number(newCabin.bags), maxBagWeightKg: Number(newCabin.weight),
    }), "Cabin added.");
  }

  async function exportCsv() {
    setError("");
    const response = await withRenewal(() => fetch(`/api/flights/${id}/passengers/export${filter ? `?status=${filter}` : ""}`));
    if (!response.ok) return setError("Could not export the passenger list.");
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement("a");
    link.href = url;
    link.download = `passengers-${flight?.flightNumber ?? id}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (accountError) return <p className="notice" role="alert">{accountError}</p>;
  if (!flight) return <p className="notice" role={error ? "alert" : "status"}>{error || "Loading the flight…"}</p>;
  const scheduled = flight.status === "scheduled";
  const usedClasses = new Set(flight.cabins.map((cabin) => cabin.cabinClass));

  return <section className="booking-panel">
    <p className="eyebrow"><Link href="/manage/airline">Airline dashboard</Link></p>
    <h1>{flight.flightNumber} · {flight.departureAirport.iataCode} → {flight.arrivalAirport.iataCode}</h1>
    <p><span className={`badge status-${scheduled ? "confirmed" : flight.status === "cancelled" ? "cancelled" : "completed"}`}>{statusNames[flight.status]}</span> Departs {flight.departureLocalDateTime.replace("T", " ")} ({flight.departureAirport.timeZone}) · arrives {flight.arrivalLocalDateTime.replace("T", " ")} ({flight.arrivalAirport.timeZone})</p>
    {!scheduled && <p className="notice">Only scheduled flights can be edited or booked. {flight.status === "cancelled" ? "This flight was cancelled." : "This flight has departed."}</p>}
    {error && <p className="notice" role="alert">{error}</p>}
    {message && <p className="notice" role="status">{message}</p>}

    {scheduled && <form className="notice booking-grid" onSubmit={saveSchedule} aria-labelledby="schedule-title">
      <h2 id="schedule-title" className="wide">Schedule</h2>
      <label className="auth-field">From<select value={schedule.from} disabled={flight.hasBookings} onChange={(e) => setSchedule({ ...schedule, from: e.target.value })}>{airports.map((a) => <option key={a._id} value={a._id}>{a.iataCode} · {a.name}</option>)}</select></label>
      <label className="auth-field">To<select value={schedule.to} disabled={flight.hasBookings} onChange={(e) => setSchedule({ ...schedule, to: e.target.value })}>{airports.map((a) => <option key={a._id} value={a._id}>{a.iataCode} · {a.name}</option>)}</select></label>
      <label className="auth-field">Departs (local)<input type="datetime-local" value={schedule.departure} onChange={(e) => setSchedule({ ...schedule, departure: e.target.value })} /></label>
      <label className="auth-field">Arrives (local)<input type="datetime-local" value={schedule.arrival} onChange={(e) => setSchedule({ ...schedule, arrival: e.target.value })} /></label>
      {flight.hasBookings && <p className="muted wide">Airports are locked because seats are booked or held.</p>}
      <div className="account-actions wide"><button type="submit">Save schedule</button></div>
    </form>}

    <section className="notice" aria-labelledby="cabins-title">
      <h2 id="cabins-title">Cabins</h2>
      {flight.cabins.length === 0 ? <p>No cabins yet. Add one so travelers can book.</p> : <table className="room-table">
        <thead><tr><th scope="col">Cabin</th><th scope="col">Fare</th><th scope="col">Seats</th><th scope="col">Free baggage</th><th /></tr></thead>
        <tbody>{flight.cabins.map((cabin) => <CabinRow key={cabin.id} flight={flight} cabin={cabin} onSaved={load} />)}</tbody>
      </table>}
      {scheduled && usedClasses.size < cabinOptions.length && <form className="booking-grid add-form" onSubmit={addCabin}>
        <label className="auth-field">Cabin class<select value={newCabin.cabinClass} onChange={(e) => setNewCabin({ ...newCabin, cabinClass: e.target.value })}>
          <option value="">Choose</option>{cabinOptions.filter(([key]) => !usedClasses.has(key)).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label className="auth-field">Fare (EGP)<input inputMode="decimal" value={newCabin.price} onChange={(e) => setNewCabin({ ...newCabin, price: e.target.value })} /></label>
        <label className="auth-field">Seats<input type="number" min="1" value={newCabin.seats} onChange={(e) => setNewCabin({ ...newCabin, seats: e.target.value })} /></label>
        <label className="auth-field">Free bags<input type="number" min="0" value={newCabin.bags} onChange={(e) => setNewCabin({ ...newCabin, bags: e.target.value })} /></label>
        <label className="auth-field">Max kg per bag<input type="number" min="1" value={newCabin.weight} onChange={(e) => setNewCabin({ ...newCabin, weight: e.target.value })} /></label>
        <div className="account-actions wide"><button type="submit">Add cabin</button></div>
      </form>}
    </section>

    <section className="notice" aria-labelledby="bookings-title">
      <h2 id="bookings-title">Bookings and passengers</h2>
      <div className="inline-form">
        <label className="auth-field inline-field">Show<select value={filter} onChange={(e) => { setFilter(e.target.value); setPage(1); }}>
          <option value="">Confirmed and cancelled</option><option value="confirmed">Confirmed</option><option value="cancelled">Cancelled</option>
        </select></label>
        <button type="button" onClick={exportCsv}>Export passengers (CSV)</button>
      </div>
      {bookings && bookings.items.length === 0 && <p className="muted">No bookings yet.</p>}
      {bookings && bookings.items.length > 0 && <ul className="plain-list">{bookings.items.map((booking) => <li key={booking.bookingId} className="activity">
        <p><strong>{booking.reference}</strong> · {booking.status} · {cabinName(booking.cabinClass)} · {booking.seats} {booking.seats === 1 ? "seat" : "seats"}</p>
        <p className="muted">{booking.passengers.map((p) => `${p.fullName} (${p.type})`).join(", ")}</p>
      </li>)}</ul>}
      {bookings && bookings.totalPages > 1 && <nav className="pager" aria-label="Booking pages">
        <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}>Previous</button>
        <span>Page {bookings.page} of {bookings.totalPages}</span>
        <button type="button" onClick={() => setPage(page + 1)} disabled={page >= bookings.totalPages}>Next</button>
      </nav>}
    </section>

    {scheduled && <section className="notice" aria-labelledby="cancel-flight">
      <h2 id="cancel-flight">Cancel this flight</h2>
      <p>The flight leaves search, pending holds are released, confirmed travelers get a 100% refund and everyone affected is notified.</p>
      <ConfirmButton className="danger-button" label="Cancel flight" title={`Cancel ${flight.flightNumber}?`} confirmLabel="Yes, cancel flight"
        message="All bookings on this flight are cancelled with full refunds. This cannot be undone."
        onConfirm={async () => {
          const result = await manage<{ cancelledBookings: number; expiredHolds: number; pendingRefunds: number }>(`/api/flights/${id}/cancel`, "POST", { confirm: true });
          await load();
          setMessage(`Flight cancelled: ${result.cancelledBookings} bookings cancelled, ${result.expiredHolds} holds released, ${result.pendingRefunds} refunds sent to Stripe.`);
        }} />
    </section>}
  </section>;
}
