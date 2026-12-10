"use client";

import Link from "next/link";
import type { City } from "../../lib/hotels";
import { useAdmin } from "../../lib/admin";
import { AccountsTab } from "./accounts-tab";
import { AnalyticsTab } from "./analytics-tab";
import { AuditTab } from "./audit-tab";
import { BookingsTab } from "./bookings-tab";
import { ProvidersTab } from "./providers-tab";
import { ReportsTab } from "./reports-tab";
import { adminTabs, type AdminTab } from "./tabs";

export function AdminDashboard({ tab, cities }: { tab: AdminTab; cities: City[] }) {
  const { account, error } = useAdmin(`/admin?tab=${tab}`);
  if (error) return <p className="notice" role="alert">{error}</p>;
  if (!account) return <p className="notice" role="status">Loading the admin dashboard…</p>;

  return <section className="booking-panel admin-panel">
    <p className="eyebrow">Administrator · {account.name}</p>
    <h1>Administration</h1>
    <nav className="tabs" aria-label="Admin dashboard">
      {adminTabs.map(([value, label]) => <Link key={value} href={`/admin?tab=${value}`} aria-current={value === tab ? "page" : undefined}>{label}</Link>)}
    </nav>
    {tab === "accounts" && <AccountsTab selfId={account.id} />}
    {tab === "providers" && <ProvidersTab cities={cities} />}
    {tab === "bookings" && <BookingsTab />}
    {tab === "reports" && <ReportsTab />}
    {tab === "audit" && <AuditTab />}
    {tab === "analytics" && <AnalyticsTab />}
  </section>;
}
