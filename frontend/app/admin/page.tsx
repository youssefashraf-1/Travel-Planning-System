import type { Metadata } from "next";
import { listPlaces } from "../../lib/backend";
import { AdminDashboard } from "./admin-dashboard";
import { adminTabs } from "./tabs";

export const metadata: Metadata = { title: "Administration · Atlas", robots: { index: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const places = await listPlaces().catch(() => ({ countries: [], cities: [] }));
  return <AdminDashboard tab={adminTabs.find(([value]) => value === tab)?.[0] ?? "accounts"} cities={places.cities} />;
}
