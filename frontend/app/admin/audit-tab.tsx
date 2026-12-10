"use client";

import { useEffect, useState, type FormEvent } from "react";
import { dateTime, manage, query, type Page } from "../../lib/admin";
import { Pager } from "../_components/pager";

interface AuditEntry { id: string; actorId: string; actorName: string; action: string; targetModel: string; targetId: string; reportId?: string; createdAt: string }

const actions: Record<string, string> = {
  account_suspended: "Account suspended",
  account_reactivated: "Account reactivated",
  account_password_reset: "Password reset",
  provider_deactivated: "Provider deactivated",
  provider_reactivated: "Provider reactivated",
  content_hidden: "Content hidden",
  content_deleted: "Content deleted",
  report_dismissed: "Report dismissed",
};
const models = ["User", "Airline", "Hotel", "BlogPost", "Comment", "Review", "Itinerary", "Report"];

/** GEN-07: the read-only history of administrator actions. */
export function AuditTab() {
  const [filters, setFilters] = useState({ action: "", targetModel: "", fromDate: "", toDate: "" });
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Page<AuditEntry>>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setError("");
    manage<Page<AuditEntry>>(`/api/admin/audit-logs${query({ ...filters, page })}`)
      .then((loaded) => { if (active) setList(loaded); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load the audit log."); });
    return () => { active = false; };
  }, [filters, page]);

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const next = Object.fromEntries(["action", "targetModel", "fromDate", "toDate"].map((key) => [key, String(fields.get(key) ?? "")])) as typeof filters;
    if (next.fromDate && next.toDate && next.fromDate > next.toDate) return setError("The start date cannot be after the end date.");
    setPage(1);
    setFilters(next);
  }

  return <section aria-label="Audit log">
    <form className="inline-form" onSubmit={filter}>
      <label className="auth-field inline-field">Action<select name="action" defaultValue="">
        <option value="">All actions</option>{Object.entries(actions).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label className="auth-field inline-field">Target<select name="targetModel" defaultValue="">
        <option value="">Everything</option>{models.map((m) => <option key={m} value={m}>{m}</option>)}
      </select></label>
      <label className="auth-field inline-field">From<input name="fromDate" type="date" /></label>
      <label className="auth-field inline-field">Until<input name="toDate" type="date" /></label>
      <button>Filter</button>
    </form>
    <p className="muted">Entries cannot be edited or deleted. The date filter uses UTC calendar days; times are shown in your time zone.</p>
    {error && <p className="field-error" role="alert">{error}</p>}
    {list?.items.length === 0 && <p className="muted">No audit entries match.</p>}
    {list && list.items.length > 0 && <table className="room-table">
      <thead><tr><th scope="col">When</th><th scope="col">Administrator</th><th scope="col">Action</th><th scope="col">Target</th></tr></thead>
      <tbody>{list.items.map((e) => <tr key={e.id}>
        <td data-label="When">{dateTime(e.createdAt)}</td>
        <td data-label="Administrator">{e.actorName}</td>
        <td data-label="Action">{actions[e.action] ?? e.action}{e.reportId && <span className="muted"> (from a report)</span>}</td>
        <td data-label="Target">{e.targetModel} <code>{e.targetId}</code></td>
      </tr>)}</tbody>
    </table>}
    {list && <Pager page={list.page} totalPages={list.totalPages} go={setPage} />}
  </section>;
}
