import Link from "next/link";
import { notFound } from "next/navigation";
import { BackendHttpError, getBackend, type Airport, type FlightDetail } from "../../../lib/backend";
import { cabinOptions, duration, fare, searchDefaults } from "../../../lib/flight-search";
import { actionPath, flightOptionsFromSearch } from "../../../lib/intent";

function backToSearch(back?: string) {
  if (typeof back !== "string" || back.length > 1000 || !back.startsWith("/flights?")) return "/flights";
  const input = new URLSearchParams(back.slice("/flights?".length));
  const result = new URLSearchParams();
  for (const key of [...Object.keys(searchDefaults), "outboundId", "returnId"]) {
    const value = input.get(key);
    if (value !== null) result.set(key, value);
  }
  return `/flights?${result}`;
}

export default async function FlightDetailsPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ back?: string; selecting?: string }>;
}) {
  const [{ id }, { back, selecting }] = await Promise.all([params, searchParams]);
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const backHref = backToSearch(back);
  let flight: FlightDetail;
  try {
    flight = await getBackend<FlightDetail>(`/api/flights/${id}`);
  } catch (error) {
    if (error instanceof BackendHttpError && error.status === 404) notFound();
    return <>
      <Link href={backHref}>← Back to search</Link>
      <p className="notice" role="alert">Flight details are unavailable. Refresh to retry or return to search.</p>
    </>;
  }

  const tiers = [...(flight.airline.cancellationTiers ?? [])].sort((a, b) => b.daysBeforeDeparture - a.daysBeforeDeparture);
  const extra = flight.airline.extraBaggagePolicy;
  return <>
    <Link href={backHref}>← Back to search</Link>
    <header className="intro">
      <p className="eyebrow">{flight.airline.name} · {flight.flightNumber}</p>
      <h1>{flight.departureAirport.iataCode} → {flight.arrivalAirport.iataCode}</h1>
      <p>{duration(flight.durationMinutes)} · All times are local</p>
      {!flight.canBook && <p className="notice flight-notice">This flight is currently unavailable for booking.</p>}
    </header>
    <div className="flight-summary">
      <AirportTime title="Departure" airport={flight.departureAirport} localTime={flight.departureLocalDateTime} />
      <AirportTime title="Arrival" airport={flight.arrivalAirport} localTime={flight.arrivalLocalDateTime} />
    </div>
    <section aria-labelledby="cabin-heading">
      <h2 id="cabin-heading">Cabins and fares</h2>
      {!flight.cabins.length && <p className="notice">No cabins are listed for this flight.</p>}
      <ul className="flight-cabins">
        {flight.cabins.map((cabin) => (
          <li className="notice" key={cabin._id}>
            <h3>{cabinOptions.find(([value]) => value === cabin.cabinClass)?.[1] ?? cabin.cabinClass}</h3>
            <strong>{fare.format(cabin.priceMinorUnits / 100)}</strong> per adult or child
            <p>{cabin.seatsRemaining} {cabin.seatsRemaining === 1 ? "seat" : "seats"} remaining</p>
            <p>{cabin.freeBagCount ? `${cabin.freeBagCount} included ${cabin.freeBagCount === 1 ? "bag" : "bags"} · ${cabin.maxBagWeightKg} kg maximum per bag` : "No included bags"}</p>
          </li>
        ))}
      </ul>
      <p>{extra && extra.maxExtraBagsPerPassenger > 0
        ? `Extra baggage costs ${fare.format(extra.pricePerBagMinorUnits / 100)} per bag, up to ${extra.maxExtraBagsPerPassenger} per passenger. Your cabin’s weight limit applies.`
        : "The airline lists no extra baggage allowance."}</p>
    </section>
    <section className="notice" aria-labelledby="policy-heading">
      <h2 id="policy-heading">Cancellation policy</h2>
      {tiers.length ? <>
        <ul>{tiers.map((tier) => <li key={tier.daysBeforeDeparture}>At least {tier.daysBeforeDeparture} days before departure · {tier.refundPercentage}% refund</li>)}</ul>
        <p>The highest eligible threshold applies. The fare is non-refundable if no tier applies.</p>
      </> : <p>The airline lists no refundable cancellation tier.</p>}
    </section>
    {flight.canBook && (selecting === "round-trip"
      ? <Link className="booking-link" href={backHref}>Return to select flights</Link>
      : <Link className="booking-link" href={actionPath("book-flight", flight._id, undefined, flightOptionsFromSearch(new URLSearchParams(backHref.split("?")[1])))}>Book this flight</Link>)}
  </>;
}

function AirportTime({ title, airport, localTime }: { title: string; airport: Airport; localTime: string }) {
  const [date, time] = localTime.split("T");
  return <section className="notice">
    <h2>{title}</h2>
    <p>{airport.name} ({airport.iataCode})</p>
    <p><time dateTime={localTime}><strong>{date} · {time}</strong></time></p>
    <p className="muted">{airport.timeZone.replaceAll("_", " ")}</p>
  </section>;
}
