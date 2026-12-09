"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest, errorMessages } from "../../../lib/auth";
import { legLabel, statusLabel, type BookingGroup, type FlightBookingList } from "../../../lib/flight-booking";
import { loginPath } from "../../../lib/intent";
import { money } from "../../../lib/money";
import { BookingKindTabs } from "../kind-tabs";

const tabs: [BookingGroup, string][] = [["upcoming", "Upcoming"], ["past", "Past"], ["cancelled", "Cancelled"]];
const empty: Record<BookingGroup, string> = {
  upcoming: "You have no upcoming flights.",
  past: "No past flights yet.",
  cancelled: "No cancelled or expired bookings.",
};
const href = (group: BookingGroup, page = 1) => `/bookings/flights?group=${group}${page > 1 ? `&page=${page}` : ""}`;

/** FLT-25: the traveler's flight bookings in three groups, 10 per page. */
export function MyFlightBookings({ group, page }: { group: BookingGroup; page: number }) {
  const router = useRouter();
  const [list, setList] = useState<FlightBookingList>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setList(undefined);
    setError("");
    apiRequest(`/api/flight-bookings?group=${group}&page=${page}`).then(async (response) => {
      if (!active) return;
      if (response.status === 401) return router.replace(loginPath(href(group, page), true));
      if (!response.ok) {
        const message = (await errorMessages(response)).join(" ");
        setError(message || "Could not load your bookings.");
        return;
      }
      const loaded: FlightBookingList = await response.json();
      if (active) setList(loaded);
    }).catch(() => { if (active) setError("Could not load your bookings. Try again."); });
    return () => { active = false; };
  }, [group, page, router]);

  return <section className="booking-panel">
    <h1>My flight bookings</h1>
    <BookingKindTabs current="flights" />
    <nav className="tabs" aria-label="Booking groups">
      {tabs.map(([value, label]) => <Link key={value} href={href(value)} aria-current={value === group ? "page" : undefined}>{label}</Link>)}
    </nav>
    {error && <p className="notice" role="alert">{error}</p>}
    {!list && !error && <p className="notice" role="status">Loading your bookings…</p>}
    {list && list.items.length === 0 && <p className="notice">{empty[group]} <Link href="/flights">Search flights</Link></p>}
    {list && list.items.length > 0 && <ul className="booking-list">
      {list.items.map((item) => <li key={item.id} className="notice booking-row">
        <div>
          <h2><Link href={`/flight-bookings/${item.id}`}>{item.segments[0].departureAirport.iataCode} → {item.segments[0].arrivalAirport.iataCode}{item.tripType === "round_trip" ? " · round trip" : ""}</Link></h2>
          {item.segments.map((segment) => <p key={segment.leg} className="muted">
            {legLabel[segment.leg]} · {segment.airlineName} {segment.flightNumber} · {segment.departureLocalDateTime.replace("T", " ")}
          </p>)}
        </div>
        <div className="booking-row-side">
          <span className={`badge status-${item.status}`}>{statusLabel[item.status]}</span>
          <span>{item.reference ? `Ref ${item.reference}` : "No reference yet"}</span>
          <span>{item.passengerCount} {item.passengerCount === 1 ? "passenger" : "passengers"} · <strong>{money(item.totalMinorUnits, item.currency)}</strong></span>
          <Link href={`/flight-bookings/${item.id}`}>{item.status === "pending_payment" ? "Continue to payment" : "View details"}</Link>
        </div>
      </li>)}
    </ul>}
    {list && list.totalPages > 1 && <nav className="pager" aria-label="Pages">
      {page > 1 ? <Link href={href(group, page - 1)}>Previous</Link> : <span />}
      <span>Page {list.page} of {list.totalPages} · {list.totalItems} bookings</span>
      {page < list.totalPages ? <Link href={href(group, page + 1)}>Next</Link> : <span />}
    </nav>}
  </section>;
}
