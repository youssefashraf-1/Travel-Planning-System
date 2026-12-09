import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { listAirports } from "../../../../../lib/backend";
import { FlightManager } from "./flight-manager";

export const metadata: Metadata = { title: "Manage flight · Atlas" };

export default async function ManageFlightPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  return <FlightManager id={id} airports={await listAirports().catch(() => [])} />;
}
