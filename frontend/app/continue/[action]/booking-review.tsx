import Link from "next/link";
import type { BookingQuote } from "../../../lib/flight-booking";
import { cabinLabel, legLabel } from "../../../lib/flight-booking";
import { duration } from "../../../lib/flight-search";

export function BookingReview({ quote, edit, hold, holding, holdUnavailable, error }: {
  quote: BookingQuote;
  edit: () => void;
  hold: () => void;
  holding: boolean;
  holdUnavailable: boolean;
  error: string;
}) {
  const currency = new Intl.NumberFormat("en", { style: "currency", currency: quote.currency });
  const money = (minor: number) => currency.format(minor / 100);

  return <section className="booking-panel">
    <h1>Review your flight booking</h1>
    <p>Prices and availability were checked by the booking service. No seats are held yet.</p>
    <div className="flight-summary">
      {quote.segments.map((segment) => <section key={segment.leg} className="notice">
        <h2>{legLabel[segment.leg]} · {segment.airlineName} {segment.flightNumber}</h2>
        <p><strong>{segment.departureAirport.iataCode} → {segment.arrivalAirport.iataCode}</strong> · {duration(segment.durationMinutes)}</p>
        <p>{segment.departureAirport.name} · {segment.departureLocalDateTime.replace("T", " ")}<br />
        {segment.arrivalAirport.name} · {segment.arrivalLocalDateTime.replace("T", " ")}</p>
        <p className="muted">Local airport times</p>
        <p>{cabinLabel(segment.cabinClass)} · {money(segment.cabinFareMinorUnits)} per adult or child · {segment.seats} {segment.seats === 1 ? "seat" : "seats"} needed</p>
        <p>{segment.freeBagCount} included bags · {segment.maxBagWeightKg} kg maximum per bag</p>
      </section>)}
    </div>
    <h2>Passengers and baggage</h2>
    {quote.passengers.map((passenger, index) => <section className="notice" key={index}>
      <h3>{passenger.fullName}</h3>
      <p>Born {passenger.dateOfBirth} · Document ending {passenger.passportOrIdNumber.slice(-4)}</p>
      <ul>{passenger.segments.map((segment) => <li key={segment.leg}>
        {legLabel[segment.leg]} · {segment.type} · {segment.type === "infant" ? "No seat" : "One seat"} · Fare {money(segment.fareMinorUnits)} · {segment.extraBagWeightsKg.length
          ? `Extra bags: ${segment.extraBagWeightsKg.map((kg) => `${kg} kg`).join(", ")}`
          : "No extra bags"} · Baggage fee {money(segment.baggageFeeMinorUnits)}
      </li>)}</ul>
    </section>)}
    <section className="notice" aria-label="Booking totals">
      <dl className="booking-totals">
        <dt>Passenger fares</dt><dd>{money(quote.faresMinorUnits)}</dd>
        <dt>Extra baggage fees</dt><dd>{money(quote.baggageFeesMinorUnits)}</dd>
        <dt><strong>Total</strong></dt><dd><strong>{money(quote.totalMinorUnits)}</strong></dd>
      </dl>
    </section>
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="account-actions">
      <button type="button" onClick={edit} disabled={holding || holdUnavailable}>Edit passengers and baggage</button>
      <button type="button" onClick={hold} disabled={holding || holdUnavailable}>{holding ? "Holding seats…" : "Continue to payment"}</button>
    </div>
    <p>Continuing requests a 10-minute seat hold. Prices and availability are checked again.</p>
    {error && <Link href="/flights">Back to flight search</Link>}
  </section>;
}
