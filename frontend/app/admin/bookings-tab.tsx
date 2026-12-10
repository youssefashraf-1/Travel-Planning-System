"use client";

import { useEffect, useState, type FormEvent } from "react";
import { dateTime, manage, query, type Page } from "../../lib/admin";
import { statusLabel, type BookingStatus } from "../../lib/flight-booking";
import { money } from "../../lib/money";
import { Pager } from "../_components/pager";

interface AdminBooking {
  id: string;
  type: "flight" | "hotel";
  reference?: string;
  user: { id: string; name: string; email: string };
  providers: { id: string; name: string; isActive: boolean }[];
  startDate?: string;
  endDate?: string;
  amountMinorUnits: number;
  currency: string;
  status: BookingStatus;
  createdAt: string;
}

const statuses: BookingStatus[] = ["pending_payment", "confirmed", "completed", "cancelled", "expired"];

/** ACC-17: every flight and hotel booking, read only. */
export function BookingsTab() {
  const [filters, setFilters] = useState({ type: "", status: "", fromDate: "", toDate: "" });
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Page<AdminBooking>>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setError("");
    manage<Page<AdminBooking>>(`/api/admin/bookings${query({ ...filters, page })}`)
      .then((loaded) => { if (active) setList(loaded); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load the bookings."); });
    return () => { active = false; };
  }, [filters, page]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const next = Object.fromEntries(["type", "status", "fromDate", "toDate"].map((key) => [key, String(fields.get(key) ?? "")])) as typeof filters;
    if (next.fromDate && next.toDate && next.fromDate > next.toDate) return setError("The start date cannot be after the end date.");
    setPage(1);
    setFilters(next);
  }

  return <section aria-label="Bookings">
    <form className="inline-form" onSubmit={filter}>
      <label className="auth-field inline-field">Type<select name="type" defaultValue="">
        <option value="">Flights and hotels</option><option value="flight">Flights</option><option value="hotel">Hotels</option>
      </select></label>
      <label className="auth-field inline-field">Status<select name="status" defaultValue="">
        <option value="">All</option>{statuses.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
      </select></label>
      <label className="auth-field inline-field">Travel from<input name="fromDate" type="date" /></label>
      <label className="auth-field inline-field">Travel until<input name="toDate" type="date" /></label>
      <button>Filter</button>
    </form>
    <p className="muted">Dates are the flight&apos;s local departure date or the hotel check-in date. This list is read only.</p>
    {error && <p className="field-error" role="alert">{error}</p>}
    {list && <p className="muted">{list.totalItems} booking{list.totalItems === 1 ? "" : "s"}</p>}
    {list?.items.length === 0 && <p className="muted">No bookings match.</p>}
    {list && list.items.length > 0 && <table className="room-table">
      <thead><tr><th scope="col">Reference</th><th scope="col">Type</th><th scope="col">Traveler</th><th scope="col">Provider</th><th scope="col">Travel dates</th><th scope="col">Amount</th><th scope="col">Status</th><th scope="col">Booked</th></tr></thead>
      <tbody>{list.items.map((b) => <tr key={b.id}>
        <td data-label="Reference">{b.reference ?? "—"}</td>
        <td data-label="Type">{b.type === "flight" ? "Flight" : "Hotel"}</td>
        <td data-label="Traveler">{b.user.name}<br /><span className="muted">{b.user.email}</span></td>
        <td data-label="Provider">{b.providers.map((p) => `${p.name}${p.isActive ? "" : " (inactive)"}`).join(", ")}</td>
        <td data-label="Travel dates">{b.startDate ?? "—"}{b.endDate && b.endDate !== b.startDate ? ` → ${b.endDate}` : ""}</td>
        <td data-label="Amount">{money(b.amountMinorUnits, b.currency)}</td>
        <td data-label="Status">{statusLabel[b.status]}</td>
        <td data-label="Booked">{dateTime(b.createdAt)}</td>
      </tr>)}</tbody>
    </table>}
    {list && <Pager page={list.page} totalPages={list.totalPages} go={setPage} />}
  </section>;
}
