"use client";

import { useEffect, useState, type FormEvent } from "react";
import { manage, query, type Page } from "../../lib/admin";
import { money } from "../../lib/money";
import { Pager } from "../_components/pager";

interface Figures { bookings: number; cancelledBookings: number; grossRevenueMinorUnits: number; refundsMinorUnits: number; netRevenueMinorUnits: number }
interface ProviderFigures extends Figures { providerType: "airline" | "hotel"; providerId: string; name: string }
type Analytics = Page<ProviderFigures> & { fromDate: string; toDate: string; currency: string; totals: Figures };

/** BON-01 (optional): bookings and revenue per airline and hotel for a period. */
export function AnalyticsTab() {
  const [filters, setFilters] = useState({ fromDate: "", toDate: "", providerType: "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Analytics>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setError("");
    manage<Analytics>(`/api/admin/analytics${query({ ...filters, page })}`)
      .then((loaded) => { if (active) setData(loaded); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load the analytics."); });
    return () => { active = false; };
  }, [filters, page]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const next = Object.fromEntries(["fromDate", "toDate", "providerType"].map((key) => [key, String(fields.get(key) ?? "")])) as typeof filters;
    if (next.fromDate && next.toDate && next.fromDate > next.toDate) return setError("The start date cannot be after the end date.");
    setPage(1);
    setFilters(next);
  }

  const cur = data?.currency ?? "EGP";
  return <section aria-label="Analytics">
    <form className="inline-form" onSubmit={filter}>
      <label className="auth-field inline-field">Paid from<input name="fromDate" type="date" /></label>
      <label className="auth-field inline-field">Paid until<input name="toDate" type="date" /></label>
      <label className="auth-field inline-field">Providers<select name="providerType" defaultValue="">
        <option value="">Airlines and hotels</option><option value="airline">Airlines</option><option value="hotel">Hotels</option>
      </select></label>
      <button>Show</button>
    </form>
    <p className="muted">Bookings paid in the period (the last 30 days by default, at most 366 days). Cancellations and refunds are those of these bookings, counted up to today.</p>
    {error && <p className="field-error" role="alert">{error}</p>}
    {data && <>
      <p><strong>{data.fromDate} to {data.toDate}</strong></p>
      <div className="stat-row">
        <div className="notice stat"><span className="muted">Bookings</span><strong>{data.totals.bookings}</strong></div>
        <div className="notice stat"><span className="muted">Later cancelled</span><strong>{data.totals.cancelledBookings}</strong></div>
        <div className="notice stat"><span className="muted">Gross revenue</span><strong>{money(data.totals.grossRevenueMinorUnits, cur)}</strong></div>
        <div className="notice stat"><span className="muted">Refunds</span><strong>{money(data.totals.refundsMinorUnits, cur)}</strong></div>
        <div className="notice stat"><span className="muted">Net revenue</span><strong>{money(data.totals.netRevenueMinorUnits, cur)}</strong></div>
      </div>
      {data.items.length === 0 ? <p className="muted">No paid bookings in this period.</p> : <table className="room-table">
        <thead><tr><th scope="col">Provider</th><th scope="col">Type</th><th scope="col">Bookings</th><th scope="col">Cancelled</th><th scope="col">Gross</th><th scope="col">Refunds</th><th scope="col">Net</th></tr></thead>
        <tbody>{data.items.map((p) => <tr key={`${p.providerType}-${p.providerId}`}>
          <td data-label="Provider">{p.name}</td>
          <td data-label="Type">{p.providerType === "airline" ? "Airline" : "Hotel"}</td>
          <td data-label="Bookings">{p.bookings}</td>
          <td data-label="Cancelled">{p.cancelledBookings}</td>
          <td data-label="Gross">{money(p.grossRevenueMinorUnits, cur)}</td>
          <td data-label="Refunds">{money(p.refundsMinorUnits, cur)}</td>
          <td data-label="Net">{money(p.netRevenueMinorUnits, cur)}</td>
        </tr>)}</tbody>
      </table>}
      <Pager page={data.page} totalPages={data.totalPages} go={setPage} />
    </>}
  </section>;
}
