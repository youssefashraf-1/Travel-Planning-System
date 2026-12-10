import type { Metadata } from "next";
import { listPlaces } from "../../lib/backend";
import { MyTrips } from "./my-trips";

export const metadata: Metadata = { title: "My trips · Atlas" };

export default async function MyTripsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  const places = await listPlaces().catch(() => null);
  return <MyTrips countries={places?.countries ?? []} page={Math.max(1, Number.parseInt(page ?? "1", 10) || 1)} />;
}
