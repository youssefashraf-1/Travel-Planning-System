import type { Metadata } from "next";
import { listPlaces } from "../../../lib/backend";
import { HotelDashboard } from "./hotel-dashboard";

export const metadata: Metadata = { title: "Hotel dashboard · Atlas" };

const tabs = ["profile", "rooms", "calendar", "reservations", "reviews"] as const;

export default async function HotelDashboardPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const places = await listPlaces().catch(() => ({ countries: [], cities: [] }));
  return <HotelDashboard tab={tabs.find((value) => value === tab) ?? "profile"} cities={places.cities} />;
}
