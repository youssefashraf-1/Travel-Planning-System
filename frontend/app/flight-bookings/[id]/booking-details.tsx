import { cabinLabel, legLabel, statusLabel, type FlightBooking } from "../../../lib/flight-booking";
import { duration } from "../../../lib/flight-search";
import { money } from "../../../lib/money";

/** FLT-25: flights, passengers and prices of one booking. */
export function BookingDetails({ booking }: { booking: FlightBooking }) {
  const price = (minor: number) => money(minor, booking.currency);
  return <>
    <div className="flight-summary">{booking.segments.map((segment) => <section key={segment.leg} className="notice">
      <h2>{legLabel[segment.leg]} · {segment.airlineName} {segment.flightNumber}</h2>
      <p><strong>{segment.departureAirport.iataCode} → {segment.arrivalAirport.iataCode}</strong> · {duration(segment.durationMinutes)}</p>
      <p>Departs {segment.departureLocalDateTime.replace("T", " ")} · {segment.departureAirport.name}<br />
        Arrives {segment.arrivalLocalDateTime.replace("T", " ")} · {segment.arrivalAirport.name}</p>
      <p className="muted">Local airport times</p>
      <p>{cabinLabel(segment.cabinClass)} · {segment.seats} {segment.seats === 1 ? "seat" : "seats"} · {segment.freeBagCount} free {segment.freeBagCount === 1 ? "bag" : "bags"} up to {segment.maxBagWeightKg} kg</p>
    </section>)}</div>
    <h2>Passengers</h2>
    {booking.passengers.map((passenger, index) => <section className="notice" key={index}>
      <h3>{passenger.fullName}</h3>
      <p>Born {passenger.dateOfBirth} · Document {passenger.passportOrIdNumber}</p>
      <ul>{passenger.segments.map((segment) => <li key={segment.leg}>
        {legLabel[segment.leg]} · {segment.type} · Fare {price(segment.fareMinorUnits)}
        {segment.extraBagWeightsKg.length > 0 && ` · Extra bags ${segment.extraBagWeightsKg.map((kg) => `${kg} kg`).join(", ")} (${price(segment.baggageFeeMinorUnits)})`}
      </li>)}</ul>
    </section>)}
    <section className="notice" aria-label="Price summary">
      <dl className="booking-totals">
        <dt>Status</dt><dd>{statusLabel[booking.status]}</dd>
        <dt>Passenger fares</dt><dd>{price(booking.faresMinorUnits)}</dd>
        <dt>Extra baggage fees</dt><dd>{price(booking.baggageFeesMinorUnits)}</dd>
        <dt><strong>Total</strong></dt><dd><strong>{price(booking.totalMinorUnits)}</strong></dd>
      </dl>
    </section>
  </>;
}
