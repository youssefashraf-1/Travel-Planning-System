import Link from "next/link";

/** Switch between flight bookings and hotel reservations. */
export function BookingKindTabs({ current }: { current: "flights" | "hotels" }) {
  return <nav className="tabs kind-tabs" aria-label="Booking type">
    <Link href="/bookings/flights" aria-current={current === "flights" ? "page" : undefined}>Flights</Link>
    <Link href="/bookings/hotels" aria-current={current === "hotels" ? "page" : undefined}>Hotels</Link>
  </nav>;
}
