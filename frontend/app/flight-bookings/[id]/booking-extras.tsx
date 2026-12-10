"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, errorMessages } from "../../../lib/auth";
import type { Flight } from "../../../lib/backend";
import type { BookingQuote, FlightBooking, Leg } from "../../../lib/flight-booking";
import { money } from "../../../lib/money";
import { PayDifference } from "../../_components/checkout";

type Segment = BookingQuote["segments"][number] & { departureAt: string };
const upcoming = (booking: FlightBooking) => (booking.segments as Segment[]).filter((s) => new Date(s.departureAt) > new Date());

const legName: Record<Leg, string> = { outbound: "Outbound", return: "Return" };

async function call<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await apiRequest(path, method, body);
  if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "That did not work. Try again.");
  return (response.status === 204 ? undefined : await response.json()) as T;
}

type SeatMap = { seats: { seat: string; available: boolean }[]; availableCount: number };

/** FLT-28 (optional): pick a seat per passenger and flight; infants sit on a lap. */
export function SeatPicker({ booking, onSaved }: { booking: FlightBooking; onSaved: () => void }) {
  const [maps, setMaps] = useState<Record<string, SeatMap>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const open = (booking.status === "confirmed" || booking.status === "pending_payment");
  const segments = upcoming(booking);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.all(segments.map(async (s) => [s.leg, await call<SeatMap>(`/api/flights/${s.flightId}/seats?cabinClass=${s.cabinClass}`)] as const))
      .then((entries) => { if (active) setMaps(Object.fromEntries(entries)); })
      .catch(() => { if (active) setError("Could not load the seat map."); });
    return () => { active = false; };
    // Reload the maps when the booking's seats change.
  }, [open, booking]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save(event: FormEvent<HTMLFormElement>, leg: Leg, passenger: number) {
    event.preventDefault();
    const seat = String(new FormData(event.currentTarget).get("seat") ?? "");
    if (!seat) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await call(`/api/flight-bookings/${booking.id}/seat`, "PATCH", { leg, passenger, seat });
      setMessage(`Seat ${seat} saved.`);
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the seat.");
    } finally {
      setBusy(false);
    }
  }

  if (!open || segments.length === 0) return null;
  return <section className="notice" aria-labelledby="seats-title">
    <h2 id="seats-title">Seats</h2>
    <p className="muted">Choose a seat for each passenger. Taken seats are not listed. Infants travel on an adult&apos;s lap.</p>
    {segments.map((s) => {
      const map = maps[s.leg];
      return <div key={s.leg}>
        <h3>{legName[s.leg]} · {s.flightNumber} {s.departureAirport.iataCode} → {s.arrivalAirport.iataCode} · {s.cabinClass.replace("_", " ")}{map && <span className="muted"> · {map.availableCount} seats free</span>}</h3>
        <ul className="plain-list">{booking.passengers.map((p, index) => {
          const seg = p.segments.find((x) => x.leg === s.leg);
          if (!seg) return null;
          if (seg.type === "infant") return <li key={index}>{p.fullName}: infant, no seat</li>;
          return <li key={index}><form className="inline-form" onSubmit={(e) => save(e, s.leg, index + 1)}>
            <span>{p.fullName}: <strong>{seg.seat ?? "no seat chosen"}</strong></span>
            <label className="auth-field inline-field">Seat<select name="seat" defaultValue="" disabled={!map}>
              <option value="" disabled>{map ? "Choose" : "Loading…"}</option>
              {map?.seats.filter((x) => x.available).map((x) => <option key={x.seat} value={x.seat}>{x.seat}</option>)}
            </select></label>
            <button disabled={busy || !map}>Save seat</button>
          </form></li>;
        })}</ul>
      </div>;
    })}
    {message && <p role="status">{message}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
  </section>;
}

type ChangeResult = { preview: boolean; changeId?: string; status: "quote" | "confirmed" | "pending_payment"; fareDifferenceMinorUnits: number; holdExpiresAt?: string; nextStep: string };

/** FLT-27 (optional): move one flight to another date or flight on the same route and cabin. */
export function FlightChange({ booking, onChanged }: { booking: FlightBooking; onChanged: () => void }) {
  const [leg, setLeg] = useState<Leg>();
  const [results, setResults] = useState<Flight[]>();
  const [chosen, setChosen] = useState<string>();
  const [quote, setQuote] = useState<ChangeResult>();
  const [pending, setPending] = useState<ChangeResult>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const changeable = upcoming(booking);
  if (booking.status !== "confirmed" || changeable.length === 0) return null;

  const counts = (l: Leg) => {
    const types = booking.passengers.map((p) => p.segments.find((s) => s.leg === l)?.type);
    return { adults: types.filter((t) => t === "adult").length, children: types.filter((t) => t === "child").length, infants: types.filter((t) => t === "infant").length };
  };

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const segment = booking.segments.find((s) => s.leg === leg);
    const date = String(new FormData(event.currentTarget).get("date") ?? "");
    if (!segment || !date) return setError("Choose a date.");
    setBusy(true); setError(""); setResults(undefined); setChosen(undefined); setQuote(undefined);
    try {
      const flight = await call<{ departureAirport: { _id: string }; arrivalAirport: { _id: string } }>(`/api/flights/${segment.flightId}`);
      const c = counts(segment.leg);
      const q = new URLSearchParams({ departureAirportId: flight.departureAirport._id, arrivalAirportId: flight.arrivalAirport._id, departureDate: date, adults: String(c.adults), children: String(c.children), infants: String(c.infants), cabinClass: segment.cabinClass });
      const found = await call<{ outbound: { items: Flight[] } }>(`/api/flights/search?${q}`);
      setResults(found.outbound.items.filter((f) => f._id !== segment.flightId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not search flights.");
    } finally { setBusy(false); }
  }

  async function change(previewOnly: boolean) {
    if (!leg || !chosen) return;
    setBusy(true); setError("");
    try {
      const result = await call<ChangeResult>(`/api/flight-bookings/${booking.id}/change-flight`, "PATCH", { leg, newFlightId: chosen, ...(previewOnly ? { previewOnly: true } : {}) });
      if (previewOnly) return setQuote(result);
      if (result.status === "pending_payment") return setPending(result);
      setLeg(undefined); setChosen(undefined); setQuote(undefined); setResults(undefined);
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not change the flight.");
    } finally { setBusy(false); }
  }

  const diff = quote?.fareDifferenceMinorUnits ?? 0;
  return <section className="notice" aria-labelledby="change-title">
    <h2 id="change-title">Change a flight</h2>
    <p className="muted">Move a flight to another date or flight on the same route and cabin before it departs. A cheaper change is refunded to your card; a dearer one is paid here within 10 minutes.</p>
    {pending?.changeId ? <>
      <p role="status">The new seats are held. Pay {money(pending.fareDifferenceMinorUnits, booking.currency)} to finish the change{pending.holdExpiresAt ? ` before ${new Date(pending.holdExpiresAt).toLocaleTimeString()}` : ""}.</p>
      <PayDifference type="flight_change" id={pending.changeId} onDone={() => { setPending(undefined); setLeg(undefined); setChosen(undefined); setQuote(undefined); setResults(undefined); onChanged(); }} />
    </> : <>
      <div className="row-actions">{changeable.map((s) => <button key={s.leg} type="button" className="tab-button" aria-pressed={leg === s.leg}
        onClick={() => { setLeg(s.leg); setChosen(undefined); setResults(undefined); setQuote(undefined); setError(""); }}>{legName[s.leg]}: {s.flightNumber} {s.departureLocalDateTime.slice(0, 10)}</button>)}</div>
      {leg && <form className="inline-form" onSubmit={search}>
        <label className="auth-field inline-field">New date<input name="date" type="date" required min={new Date().toISOString().slice(0, 10)} /></label>
        <button disabled={busy}>Find flights</button>
      </form>}
      {results?.length === 0 && <p className="muted">No other flights on that date with enough seats in this cabin.</p>}
      {results && results.length > 0 && <ul className="plain-list">{results.map((f) => <li key={f._id}><label className="check-field">
        <input type="radio" name="newFlight" checked={chosen === f._id} onChange={() => { setChosen(f._id); setQuote(undefined); }} />
        {f.airline.name} {f.flightNumber} · {f.departureLocalDateTime.replace("T", " ")} → {f.arrivalLocalDateTime.replace("T", " ")}
      </label></li>)}</ul>}
      {chosen && !quote && <button type="button" onClick={() => change(true)} disabled={busy}>See the price difference</button>}
      {quote && <div className="notice">
        <p><strong>{diff > 0 ? `You pay ${money(diff, booking.currency)} more.` : diff < 0 ? `You get ${money(-diff, booking.currency)} back to your card.` : "Same price."}</strong></p>
        <p className="muted">{diff > 0 ? "Confirming holds the new seats for 10 minutes while you pay the difference by card." : diff < 0 ? "Confirming changes the flight now and refunds the difference to the card you paid with." : "Confirming changes the flight now."} Seats chosen on the old flight are cleared.</p>
        <div className="row-actions">
          <button type="button" onClick={() => change(false)} disabled={busy}>{busy ? "Changing…" : diff > 0 ? "Hold new seats and pay" : "Confirm change"}</button>
          <button type="button" className="link-button" onClick={() => setQuote(undefined)} disabled={busy}>Cancel</button>
        </div>
      </div>}
    </>}
    {error && <p className="field-error" role="alert">{error}</p>}
  </section>;
}
