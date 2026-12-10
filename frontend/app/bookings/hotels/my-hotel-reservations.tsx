"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest, errorMessages } from "../../../lib/auth";
import { statusLabel } from "../../../lib/flight-booking";
import type { HotelBookingList } from "../../../lib/hotels";
import { actionPath, loginPath } from "../../../lib/intent";
import { money } from "../../../lib/money";
import { BookingKindTabs } from "../kind-tabs";

type Group = HotelBookingList["group"];
const tabs: [Group, string][] = [["upcoming", "Upcoming"], ["past", "Past"], ["cancelled", "Cancelled"]];
const empty: Record<Group, string> = {
  upcoming: "You have no upcoming stays.",
  past: "No past stays yet.",
  cancelled: "No cancelled or expired reservations.",
};
const href = (group: Group, page = 1) => `/bookings/hotels?group=${group}${page > 1 ? `&page=${page}` : ""}`;

/** HTL-20: the traveler's hotel reservations in three groups, 10 per page. */
export function MyHotelReservations({ group, page }: { group: Group; page: number }) {
  const router = useRouter();
  const [list, setList] = useState<HotelBookingList>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setList(undefined);
    setError("");
    apiRequest(`/api/hotel-bookings?group=${group}&page=${page}`).then(async (response) => {
      if (!active) return;
      if (response.status === 401) return router.replace(loginPath(href(group, page), true));
      if (!response.ok) {
        setError((await errorMessages(response)).join(" ") || "Could not load your reservations.");
        return;
      }
      const loaded: HotelBookingList = await response.json();
      if (active) setList(loaded);
    }).catch(() => { if (active) setError("Could not load your reservations. Try again."); });
    return () => { active = false; };
  }, [group, page, router]);

  return <section className="booking-panel">
    <h1>My hotel reservations</h1>
    <BookingKindTabs current="hotels" />
    <nav className="tabs" aria-label="Reservation groups">
      {tabs.map(([value, label]) => <Link key={value} href={href(value)} aria-current={value === group ? "page" : undefined}>{label}</Link>)}
    </nav>
    {error && <p className="notice" role="alert">{error}</p>}
    {!list && !error && <p className="notice" role="status">Loading your reservations…</p>}
    {list && list.items.length === 0 && <p className="notice">{empty[group]} <Link href="/hotels">Search hotels</Link></p>}
    {list && list.items.length > 0 && <ul className="booking-list">
      {list.items.map((item) => <li key={item.id} className="notice booking-row">
        <div>
          <h2><Link href={`/hotel-bookings/${item.id}`}>{item.hotel.name}</Link></h2>
          <p className="muted">{item.hotel.cityName} · {item.checkInDate} to {item.checkOutDate} · {item.nights} {item.nights === 1 ? "night" : "nights"}</p>
          <p className="muted">{item.rooms.length} {item.rooms.length === 1 ? "room" : "rooms"} ({item.rooms.map((room) => room.label).join(", ")}) · {item.guests} {item.guests === 1 ? "guest" : "guests"}</p>
        </div>
        <div className="booking-row-side">
          <span className={`badge status-${item.status}`}>{statusLabel[item.status]}</span>
          <span>{item.reference ? `Ref ${item.reference}` : "No reference yet"}</span>
          <strong>{money(item.totalMinorUnits, item.currency)}</strong>
          <Link href={item.status === "completed" ? actionPath("review-stay", item.id) : `/hotel-bookings/${item.id}`}>
            {item.status === "pending_payment" ? "Continue to payment" : item.status === "completed" ? "View and review" : "View details"}
          </Link>
        </div>
      </li>)}
    </ul>}
    {list && list.totalPages > 1 && <nav className="pager" aria-label="Pages">
      {page > 1 ? <Link href={href(group, page - 1)}>Previous</Link> : <span />}
      <span>Page {list.page} of {list.totalPages}</span>
      {page < list.totalPages ? <Link href={href(group, page + 1)}>Next</Link> : <span />}
    </nav>}
  </section>;
}
