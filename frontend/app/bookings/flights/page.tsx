import type { Metadata } from "next";
import type { BookingGroup } from "../../../lib/flight-booking";
import { MyFlightBookings } from "./my-flight-bookings";

export const metadata: Metadata = { title: "My flight bookings · Atlas" };

const groups: BookingGroup[] = ["upcoming", "past", "cancelled"];

export default async function MyFlightBookingsPage({ searchParams }: { searchParams: Promise<{ group?: string; page?: string }> }) {
  const query = await searchParams;
  const group = groups.find((value) => value === query.group) ?? "upcoming";
  const page = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  return <MyFlightBookings group={group} page={page} />;
}
