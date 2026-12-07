"use client";

import Link from "next/link";
import { actionPath } from "../../lib/intent";
import { useRef } from "react";
import type { Flight } from "../../lib/backend";

export function FlightDetails({ flight }: { flight: Flight }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = `flight-${flight._id}-title`;

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()}>View flight</button>
      <dialog ref={dialog} aria-labelledby={titleId}>
        <h2 id={titleId}>{flight.airline.name} · {flight.flightNumber}</h2>
        <p>{flight.departureAirport.name} → {flight.arrivalAirport.name}</p>
        <ul>
          {flight.cabins.map((cabin) => (
            <li key={cabin._id}>
              {cabin.cabinClass.replaceAll("_", " ")} · {cabin.seatsRemaining} seats · {cabin.freeBagCount} included bags
              {cabin.freeBagCount > 0 && ` (up to ${cabin.maxBagWeightKg} kg each)`}
            </li>
          ))}
        </ul>
        <Link href={actionPath("book-flight", flight._id)}>Book this flight</Link>
        <form method="dialog"><button autoFocus>Close</button></form>
      </dialog>
    </>
  );
}
