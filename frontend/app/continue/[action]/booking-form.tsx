"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { errorMessages, withRenewal } from "../../../lib/auth";
import type { FlightDetail } from "../../../lib/backend";
import {
  baggageLimit, cabinFor, cabinLabel, legLabel, maxPassengers, passengerTypeOn,
  type BookingQuote, type FlightHold, type Leg, type Passenger, type PassengerType,
} from "../../../lib/flight-booking";
import { fare, isCalendarDate, passengerError } from "../../../lib/flight-search";
import { loginPath } from "../../../lib/intent";
import { BookingReview } from "./booking-review";

type Draft = Omit<Passenger, "outboundExtraBagWeightsKg" | "returnExtraBagWeightsKg"> & {
  key: number;
  bags: Record<Leg, string[]>;
};
const types: PassengerType[] = ["adult", "child", "infant"];
const newPassenger = (type: PassengerType, key: number): Draft => ({
  key, type, fullName: "", dateOfBirth: "", passportOrIdNumber: "", bags: { outbound: [], return: [] },
});

function initialCabin(flight: FlightDetail, preferred?: string) {
  return flight.cabins.find((cabin) => cabin.cabinClass === preferred && cabin.seatsRemaining > 0)?.cabinClass
    ?? flight.cabins.find((cabin) => cabin.seatsRemaining > 0)?.cabinClass ?? "";
}

export function BookingForm({ outbound, inbound, party = [1, 0, 0], preferredCabin, path }: {
  outbound: FlightDetail;
  inbound?: FlightDetail;
  party?: number[];
  preferredCabin?: string;
  path: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => types.flatMap((type, index) =>
    Array.from({ length: party[index] }, (_, offset) => newPassenger(type, index * maxPassengers + offset)),
  ));
  const nextKey = useRef(types.length * maxPassengers);
  const [outCabin, setOutCabin] = useState(() => initialCabin(outbound, preferredCabin));
  const [inCabin, setInCabin] = useState(() => inbound ? initialCabin(inbound, preferredCabin) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<{ quote: BookingQuote; request: string }>();
  const [holding, setHolding] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const holdRequest = useRef(false);
  const legs: { leg: Leg; flight: FlightDetail; cabin: string }[] = [
    { leg: "outbound", flight: outbound, cabin: outCabin },
    ...(inbound ? [{ leg: "return" as const, flight: inbound, cabin: inCabin }] : []),
  ];

  function update(key: number, changes: Partial<Draft>) {
    setDraft((items) => items.map((item) => item.key === key ? { ...item, ...changes } : item));
  }

  function changeCabin(leg: Leg, flight: FlightDetail, value: string) {
    const limit = baggageLimit(flight, value);
    (leg === "outbound" ? setOutCabin : setInCabin)(value);
    setDraft((items) => items.map((item) => ({ ...item,
      bags: { ...item.bags, [leg]: item.bags[leg].slice(0, limit.maxBags) },
    })));
  }

  async function requestReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError("");
    const counts = types.map((type) => String(draft.filter((item) => item.type === type).length));
    const issue = passengerError(counts[0], counts[1], counts[2]);
    if (issue) return setError(issue);
    const departureDate = outbound.departureLocalDateTime.slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    for (const [index, item] of draft.entries()) {
      if (!item.fullName.trim() || !/^[A-Z0-9-]{3,30}$/i.test(item.passportOrIdNumber.trim())) {
        return setError(`Passenger ${index + 1} needs a name and a valid passport or ID number.`);
      }
      if (!isCalendarDate(item.dateOfBirth) || item.dateOfBirth > today || item.dateOfBirth > departureDate) {
        return setError(`Passenger ${index + 1} needs a valid date of birth.`);
      }
      const actual = passengerTypeOn(item.dateOfBirth, departureDate);
      if (actual !== item.type) return setError(`Passenger ${index + 1} is entered as ${item.type} but will be ${actual === "adult" || actual === "infant" ? "an" : "a"} ${actual} on the outbound date.`);
      for (const { leg, flight, cabin } of legs) {
        const limit = baggageLimit(flight, cabin);
        const weights = item.bags[leg].map(Number);
        if (weights.length > limit.maxBags || weights.some((weight) => !Number.isFinite(weight) || weight <= 0 || weight > limit.maxWeight)) {
          return setError(`Passenger ${index + 1} can add up to ${limit.maxBags} extra bags on ${flight.flightNumber}, each over 0 and at most ${limit.maxWeight} kg.`);
        }
      }
    }
    const passengers: Passenger[] = draft.map((item) => ({
      type: item.type,
      fullName: item.fullName.trim(),
      dateOfBirth: item.dateOfBirth,
      passportOrIdNumber: item.passportOrIdNumber.trim(),
      outboundExtraBagWeightsKg: item.bags.outbound.map(Number),
      ...(inbound ? { returnExtraBagWeightsKg: item.bags.return.map(Number) } : {}),
    }));

    setBusy(true);
    try {
      const body = JSON.stringify({
        outboundFlightId: outbound._id,
        outboundCabinClass: outCabin,
        ...(inbound ? { returnFlightId: inbound._id, returnCabinClass: inCabin } : {}),
        passengers,
      });
      const response = await withRenewal(() => fetch("/api/flight-bookings", {
        method: "POST", headers: { "Content-Type": "application/json" }, body,
        credentials: "same-origin", cache: "no-store",
      }));
      if (response.status === 401) return router.replace(loginPath(path, true));
      if (!response.ok) {
        setError((await errorMessages(response)).join(" ") || "We could not price these flights. Try again.");
        return;
      }
      setReview({ quote: await response.json(), request: body });
    } catch {
      setError("Booking review is unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function holdSeats() {
    if (!review || holdRequest.current) return;
    holdRequest.current = true;
    setHolding(true);
    setReviewError("");
    try {
      const response = await withRenewal(() => fetch("/api/flight-bookings/hold", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: review.request,
        credentials: "same-origin", cache: "no-store",
      }));
      if (response.status === 401) {
        router.replace(loginPath(path, true));
        return;
      }
      if (!response.ok) {
        const message = (await errorMessages(response)).join(" ");
        if (response.status === 409 || response.status === 404) {
          setReviewError(`${message || "The selected flight is no longer available."} Search again for another flight or edit the cabin and request a new quote.`);
        } else {
          setReviewError(message || "We could not confirm a seat hold. Check your bookings before trying again.");
        }
        if (response.status < 500) holdRequest.current = false;
        return;
      }
      const held: FlightHold = await response.json();
      router.replace(`/flight-bookings/${encodeURIComponent(held.id)}`);
    } catch {
      setReviewError("We could not confirm the result of your request. Check your bookings before trying again.");
    } finally {
      setHolding(false);
    }
  }

  if (review) return <BookingReview quote={review.quote} edit={() => { setReview(undefined); setReviewError(""); }}
    hold={holdSeats} holding={holding} holdUnavailable={holdRequest.current} error={reviewError} />;

  return <section className="booking-panel">
    <Link href="/flights">← Back to flight search</Link>
    <h1>Passenger details</h1>
    <p>Adults are 12+, children are 2–11, and infants are under 2 on the outbound date. Infants pay 10% of the fare and do not use a seat while under 2.</p>
    <form method="post" className="booking-form" onSubmit={requestReview} noValidate>
      <fieldset disabled={busy} className="booking-fields">
        <legend>Flights and cabins</legend>
        <div className="flight-summary">{legs.map(({ leg, flight, cabin }) => <div key={leg} className="notice">
          <strong>{legLabel[leg]} · {flight.airline.name} {flight.flightNumber}</strong>
          <p>{flight.departureAirport.iataCode} → {flight.arrivalAirport.iataCode} · {flight.departureLocalDateTime.replace("T", " ")}</p>
          <label className="auth-field">{legLabel[leg]} cabin
            <select value={cabin} onChange={(event) => changeCabin(leg, flight, event.target.value)}>
              {flight.cabins.map((option) => <option key={option._id} value={option.cabinClass} disabled={option.seatsRemaining === 0}>
                {cabinLabel(option.cabinClass)} · {fare.format(option.priceMinorUnits / 100)} · {option.seatsRemaining} seats
              </option>)}
            </select>
          </label>
          <p className="muted">Included bags per passenger · {cabinFor(flight, cabin)?.freeBagCount ?? 0}</p>
        </div>)}</div>
      </fieldset>
      {draft.map((item, index) => <fieldset key={item.key} className="booking-fields" disabled={busy}>
        <legend>Passenger {index + 1}</legend>
        <div className="booking-grid">
          <label className="auth-field">Passenger {index + 1} type<select value={item.type} onChange={(event) => update(item.key, { type: event.target.value as PassengerType })}>
            {types.map((type) => <option key={type} value={type}>{type}</option>)}
          </select></label>
          <label className="auth-field">Passenger {index + 1} full name<input value={item.fullName} onChange={(event) => update(item.key, { fullName: event.target.value })} maxLength={100} required /></label>
          <label className="auth-field">Passenger {index + 1} date of birth<input type="date" value={item.dateOfBirth} onInput={(event) => update(item.key, { dateOfBirth: event.currentTarget.value })} required /></label>
          <label className="auth-field">Passenger {index + 1} passport or ID number<input value={item.passportOrIdNumber} onChange={(event) => update(item.key, { passportOrIdNumber: event.target.value })} autoComplete="off" maxLength={30} required /></label>
        </div>
        <div className="flight-summary">{legs.map(({ leg, flight, cabin }) => {
          const limit = baggageLimit(flight, cabin);
          const bags = item.bags[leg];
          const setBags = (values: string[]) => update(item.key, { bags: { ...item.bags, [leg]: values } });
          return <section className="notice" key={leg}>
            <h3>{legLabel[leg]} extra baggage</h3>
            {limit.maxBags ? <>
              <p>Up to {limit.maxBags} extra bags per passenger · {limit.maxWeight} kg maximum per bag · {fare.format(limit.fee / 100)} per bag</p>
              {bags.map((weight, bag) => <div className="bag-row" key={bag}>
                <label className="auth-field">Passenger {index + 1} {leg} bag {bag + 1} weight (kg)
                  <input type="number" step="any" max={limit.maxWeight} value={weight} onChange={(event) => setBags(bags.map((value, i) => i === bag ? event.target.value : value))} required />
                </label>
                <button type="button" onClick={() => setBags(bags.filter((_, i) => i !== bag))}>Remove bag</button>
              </div>)}
              <button type="button" disabled={bags.length >= limit.maxBags} onClick={() => setBags([...bags, ""])}>Add {leg} bag</button>
            </> : <p>Extra bags are unavailable for this cabin.</p>}
          </section>;
        })}</div>
        {draft.length > 1 && <button type="button" onClick={() => setDraft((items) => items.filter(({ key }) => key !== item.key))}>Remove passenger {index + 1}</button>}
      </fieldset>)}
      <div className="account-actions">
        <button type="button" disabled={busy || draft.length >= maxPassengers} onClick={() => setDraft([...draft, newPassenger("adult", nextKey.current++)])}>Add passenger</button>
        <button type="submit" disabled={busy}>{busy ? "Checking fares…" : "Review booking"}</button>
      </div>
      {error && <p className="notice" role="alert">{error}</p>}
    </form>
  </section>;
}
