import type { Metadata } from "next";
import { MyHotelReservations } from "./my-hotel-reservations";

export const metadata: Metadata = { title: "My hotel reservations · Atlas" };

const groups = ["upcoming", "past", "cancelled"] as const;

export default async function MyHotelReservationsPage({ searchParams }: { searchParams: Promise<{ group?: string; page?: string }> }) {
  const query = await searchParams;
  const group = groups.find((value) => value === query.group) ?? "upcoming";
  const page = Math.max(1, Math.min(10_000, Number.parseInt(query.page ?? "1", 10) || 1));
  return <MyHotelReservations group={group} page={page} />;
}
