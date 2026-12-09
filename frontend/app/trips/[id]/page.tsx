import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getBackend, listAirports, listPlaces } from "../../../lib/backend";
import { TripEditor } from "./trip-editor";

export const metadata: Metadata = { title: "Trip planner · Atlas" };

/** Private editor: data comes from NestJS in the browser with the owner's session. */
export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const [places, airports, currencies] = await Promise.all([
    listPlaces().catch(() => ({ countries: [], cities: [] })),
    listAirports().catch(() => []),
    getBackend<{ code: string }[]>("/api/currencies").then((list) => list.map((c) => c.code)).catch(() => ["EGP"]),
  ]);
  return <TripEditor id={id} countries={places.countries} cities={places.cities} airports={airports} currencies={currencies} />;
}
