"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { manage, query, type AdminProvider, type Page, type ProviderType } from "../../lib/admin";
import type { City } from "../../lib/hotels";
import { ConfirmButton } from "../_components/confirm-button";
import { Pager } from "../_components/pager";

const timeZones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];

/** ACC-12: a new airline needs its name and code; the moderator fills in the rest. */
function CreateAirline({ created }: { created: (text: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const body = { name: String(fields.get("name") ?? "").trim(), code: String(fields.get("code") ?? "").trim().toUpperCase() };
    setBusy(true);
    setError("");
    try {
      await manage("/api/airlines", "POST", body);
      form.reset();
      created(`Airline ${body.name} was created. Create an airline moderator for it in the Accounts tab.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the airline.");
    } finally {
      setBusy(false);
    }
  }
  return <form className="auth-form" onSubmit={submit}>
    <label className="auth-field">Airline name<input name="name" required maxLength={150} /></label>
    <label className="auth-field">Airline code<input name="code" required maxLength={20} placeholder="MS" /></label>
    {error && <p className="field-error" role="alert">{error}</p>}
    <button disabled={busy}>{busy ? "Creating…" : "Create airline"}</button>
  </form>;
}

/** ACC-12: a new hotel with its city, local time zone and star class. */
function CreateHotel({ cities, created }: { cities: City[]; created: (text: string) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const city = cities.find((c) => c.id === fields.get("cityId"));
    const timeZone = String(fields.get("timeZone") ?? "").trim();
    if (!city) return setError("Choose the hotel's city.");
    if (timeZones.length && !timeZones.includes(timeZone)) return setError("Choose a time zone from the list, for example Africa/Cairo.");
    const body = {
      name: String(fields.get("name") ?? "").trim(),
      address: String(fields.get("address") ?? "").trim(),
      cityId: city.id,
      countryCode: city.countryCode,
      timeZone,
      description: String(fields.get("description") ?? "").trim(),
      starClass: Number(fields.get("starClass")),
      amenities: String(fields.get("amenities") ?? "").split(",").map((a) => a.trim()).filter(Boolean),
    };
    setBusy(true);
    setError("");
    try {
      await manage("/api/hotels", "POST", body);
      form.reset();
      created(`Hotel ${body.name} was created. Create a hotel moderator for it in the Accounts tab.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the hotel.");
    } finally {
      setBusy(false);
    }
  }
  return <form className="auth-form" onSubmit={submit}>
    <label className="auth-field">Hotel name<input name="name" required maxLength={150} /></label>
    <label className="auth-field">Address<input name="address" required maxLength={300} /></label>
    <label className="auth-field">City<select name="cityId" required defaultValue="">
      <option value="" disabled>Choose a city</option>
      {cities.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.countryCode})</option>)}
    </select></label>
    <label className="auth-field">Time zone<input name="timeZone" list="admin-time-zones" required placeholder="Africa/Cairo" /></label>
    <datalist id="admin-time-zones">{timeZones.map((zone) => <option key={zone} value={zone} />)}</datalist>
    <label className="auth-field">Description<textarea name="description" required maxLength={3000} rows={3} /></label>
    <label className="auth-field">Star class<select name="starClass" defaultValue="3">{[1, 2, 3, 4, 5].map((s) => <option key={s} value={s}>{s} star{s > 1 ? "s" : ""}</option>)}</select></label>
    <label className="auth-field">Amenities (comma separated, optional)<input name="amenities" placeholder="Wi-Fi, Pool" /></label>
    {error && <p className="field-error" role="alert">{error}</p>}
    <button disabled={busy}>{busy ? "Creating…" : "Create hotel"}</button>
  </form>;
}

/** ACC-12, ACC-15: create providers and deactivate or reactivate them. */
export function ProvidersTab({ cities }: { cities: City[] }) {
  const [type, setType] = useState<ProviderType>("airline");
  const [filters, setFilters] = useState({ search: "", isActive: "" });
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Page<AdminProvider>>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setError("");
    try { setList(await manage<Page<AdminProvider>>(`/api/admin/providers/${type}${query({ ...filters, page })}`)); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load the providers."); }
  }, [type, filters, page]);
  useEffect(() => { void load(); }, [load]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setPage(1);
    setFilters({ search: String(fields.get("search") ?? "").trim(), isActive: String(fields.get("isActive") ?? "") });
  }

  async function setActive(provider: AdminProvider, active: boolean) {
    await manage(`/api/admin/providers/${type}/${provider.id}/${active ? "reactivate" : "deactivate"}`, "PATCH", { confirm: true });
    setMessage(active ? `${provider.name} accepts new bookings again.` : `${provider.name} is deactivated and hidden from search. Confirmed bookings stay valid.`);
    await load();
  }

  const created = (text: string) => { setMessage(text); void load(); };
  const noun = type === "airline" ? "airline" : "hotel";

  return <section aria-label="Airlines and hotels">
    <div className="tabs" role="group" aria-label="Provider type">
      {(["airline", "hotel"] as const).map((value) => <button key={value} type="button" className="tab-button" aria-pressed={value === type}
        onClick={() => { setType(value); setPage(1); setMessage(""); }}>{value === "airline" ? "Airlines" : "Hotels"}</button>)}
    </div>
    <details className="notice admin-create">
      <summary>Create {type === "airline" ? "an airline" : "a hotel"}</summary>
      {type === "airline" ? <CreateAirline created={created} /> : <CreateHotel cities={cities} created={created} />}
    </details>
    <form className="inline-form" onSubmit={search} role="search">
      <label className="auth-field inline-field">Name<input name="search" type="search" maxLength={100} defaultValue={filters.search} /></label>
      <label className="auth-field inline-field">Status<select name="isActive" defaultValue={filters.isActive}>
        <option value="">All</option><option value="true">Active</option><option value="false">Inactive</option>
      </select></label>
      <button>Search</button>
    </form>
    {message && <p className="notice" role="status">{message}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
    {list?.items.length === 0 && <p className="muted">No {noun}s match.</p>}
    {list && list.items.length > 0 && <table className="room-table">
      <thead><tr><th scope="col">Name</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead>
      <tbody>{list.items.map((p) => <tr key={p.id}>
        <td data-label="Name">{type === "hotel" ? <Link href={`/hotels/${p.id}`}>{p.name}</Link> : p.name}</td>
        <td data-label="Status"><span className={`badge status-${p.isActive ? "active" : "suspended"}`}>{p.isActive ? "Active" : "Inactive"}</span></td>
        <td data-label="Actions" className="row-actions">{p.isActive
          ? <ConfirmButton label="Deactivate" title={`Deactivate ${p.name}?`} confirmLabel="Yes, deactivate"
            message={`New bookings stop and pending payment holds end. Confirmed bookings stay valid. Its moderators and affected travelers are notified.`}
            onConfirm={() => setActive(p, false)} />
          : <ConfirmButton label="Reactivate" title={`Reactivate ${p.name}?`} confirmLabel="Yes, reactivate" className="link-button"
            message="It appears in search and accepts new bookings again." onConfirm={() => setActive(p, true)} />}
        </td>
      </tr>)}</tbody>
    </table>}
    {list && <Pager page={list.page} totalPages={list.totalPages} go={setPage} />}
  </section>;
}
