"use client";

import Link from "next/link";
import { useState } from "react";
import type { Flight } from "../../lib/backend";
import { actionPath, flightOptionsFromSearch } from "../../lib/intent";
import { duration, fare } from "../../lib/flight-search";

export function FlightResults({ outbound, inbound, searchQuery, selectedOutbound, selectedReturn }: {
  outbound: Flight[];
  inbound?: Flight[];
  searchQuery: string;
  selectedOutbound?: string;
  selectedReturn?: string;
}) {
  const [out, setOut] = useState(() => outbound.find((flight) => flight._id === selectedOutbound));
  const [back, setBack] = useState(() => inbound?.find((flight) =>
    flight._id === selectedReturn && out && Date.parse(flight.departureAt) > Date.parse(out.arrivalAt),
  ));
  const roundTrip = inbound !== undefined;
  const compatible = inbound?.filter((flight) => !out || Date.parse(flight.departureAt) > Date.parse(out.arrivalAt));

  const backQuery = new URLSearchParams(searchQuery);
  if (out) backQuery.set("outboundId", out._id);
  if (back) backQuery.set("returnId", back._id);
  const detailsQuery = new URLSearchParams({ back: `/flights?${backQuery}` });
  if (roundTrip) detailsQuery.set("selecting", "round-trip");

  return <>
    <FlightLeg title={roundTrip ? "Outbound flights" : "Flight results"} flights={outbound} detailsQuery={detailsQuery.toString()} selected={out} pick={roundTrip ? (flight) => { setOut(flight); setBack(undefined); } : undefined} />
    {roundTrip && <>
      {!out && <p className="notice" role="status">Choose an outbound flight to select a return flight.</p>}
      {out && <FlightLeg key={out._id} title="Return flights" flights={compatible ?? []} detailsQuery={detailsQuery.toString()} selected={back} pick={setBack} />}
      {out && back && <section className="notice" aria-label="Selected round trip">
        <h2>Selected round trip</h2>
        <p>{out.flightNumber} outbound · {back.flightNumber} return</p>
        <Link className="booking-link" href={actionPath("book-flight", out._id, back._id, flightOptionsFromSearch(backQuery))}>Continue with these flights</Link>
      </section>}
    </>}
  </>;
}

function FlightLeg({ title, flights, detailsQuery, selected, pick }: {
  title: string;
  flights: Flight[];
  detailsQuery: string;
  selected?: Flight;
  pick?: (flight: Flight) => void;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const pages = Math.ceil(flights.length / pageSize);
  return <section aria-label={title}>
    <h2>{title}</h2>
    {!flights.length && <p className="notice">No flights found. Try a different route, date or cabin.</p>}
    {flights.slice((page - 1) * pageSize, page * pageSize).map((flight) => (
      <article className="flight-row" key={flight._id} data-selected={selected?._id === flight._id}>
        <h2>{flight.airline.name} · {flight.flightNumber}</h2>
        <div className="flight-times">
          <div><strong>{flight.departureAirport.iataCode}</strong><br />{flight.departureLocalDateTime.replace("T", " ")}</div>
          <span className="muted">{duration(flight.durationMinutes)}</span>
          <div><strong>{flight.arrivalAirport.iataCode}</strong><br />{flight.arrivalLocalDateTime.replace("T", " ")}</div>
        </div>
        <div className="fare"><strong>{fare.format(flight.priceMinorUnits / 100)}</strong><span className="muted">Per adult or child</span></div>
        <div className="flight-actions">
          <Link href={`/flights/${flight._id}?${detailsQuery}`}>View flight</Link>
          {pick && <button type="button" aria-pressed={selected?._id === flight._id} onClick={() => pick(flight)}>
            {selected?._id === flight._id ? "Selected" : title === "Return flights" ? "Select return" : "Select outbound"}
          </button>}
        </div>
      </article>
    ))}
    {pages > 1 && <div className="account-actions">
      <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous page</button>
      <span role="status">Page {page} of {pages}</span>
      <button type="button" disabled={page === pages} onClick={() => setPage(page + 1)}>Next page</button>
    </div>}
  </section>;
}
