import type { Metadata } from "next";
import { listAirports } from "../../../lib/backend";
import { AirlineDashboard } from "./airline-dashboard";

export const metadata: Metadata = { title: "Airline dashboard · Atlas" };

export default async function AirlineDashboardPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const { status, page } = await searchParams;
  const airports = await listAirports().catch(() => []);
  const tab = ["scheduled", "departed", "cancelled"].includes(status ?? "") ? status! : "scheduled";
  return <AirlineDashboard airports={airports} status={tab} page={Math.max(1, Number.parseInt(page ?? "1", 10) || 1)} />;
}
