"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Country } from "../../lib/hotels";
import { loginPath } from "../../lib/intent";
import { ApiError } from "../../lib/payments";
import { tripDelete, tripRequest, type Trip, type TripSummary } from "../../lib/trips";

type List = { items: TripSummary[]; page: number; totalPages: number; totalItems: number };

export function CountryPicker({ countries, value, onChange }: { countries: Country[]; value: string[]; onChange: (codes: string[]) => void }) {
  return <fieldset className="booking-fields country-picker">
    <legend>Countries (one or more)</legend>
    {countries.map((country) => <label key={country.code} className="consent">
      <input type="checkbox" checked={value.includes(country.code)}
        onChange={(event) => onChange(event.target.checked ? [...value, country.code] : value.filter((code) => code !== country.code))} />
      {country.name}
    </label>)}
  </fieldset>;
}

/** ITN-01, ITN-03: create and list the traveler's itineraries, newest change first. */
export function MyTrips({ countries, page }: { countries: Country[]; page: number }) {
  const router = useRouter();
  const [list, setList] = useState<List>();
  const [error, setError] = useState("");
  const [title, setTitle] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [formError, setFormError] = useState("");
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<TripSummary>();
  const dialog = useRef<HTMLDialogElement>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setList(await tripRequest<List>(`/api/itineraries?page=${page}`));
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) return router.replace(loginPath("/trips", true));
      setError(caught instanceof ApiError ? caught.message : "Could not load your trips.");
    }
  }, [page, router]);
  useEffect(() => { void load(); }, [load]);

  async function create(event: FormEvent) {
    event.preventDefault();
    const issue = !title.trim() ? "Enter a title." : title.trim().length > 100 ? "Keep the title to 100 characters."
      : !codes.length ? "Choose at least one country." : !startDate ? "Choose a start date." : "";
    setFormError(issue);
    if (issue) return;
    setCreating(true);
    try {
      const trip = await tripRequest<Trip>("/api/itineraries", "POST", { title: title.trim(), countryCodes: codes, startDate });
      router.push(`/trips/${trip.id}`);
    } catch (caught) {
      setFormError(caught instanceof ApiError ? caught.message : "Could not create the trip.");
      setCreating(false);
    }
  }

  async function remove() {
    if (!deleting) return;
    try {
      await tripDelete(`/api/itineraries/${deleting.id}`);
      dialog.current?.close();
      setDeleting(undefined);
      void load();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not delete the trip.");
      dialog.current?.close();
    }
  }

  return <section className="booking-panel">
    <h1>My trips</h1>
    <p className="muted">Plan day by day, keep a budget, and share a trip when you are ready. New trips are private.</p>
    <form className="notice auth-form" onSubmit={create} aria-labelledby="new-trip">
      <h2 id="new-trip">New trip</h2>
      <label className="auth-field">Title<input value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} required /></label>
      <CountryPicker countries={countries} value={codes} onChange={setCodes} />
      <label className="auth-field">Start date<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} required /></label>
      {formError && <p className="field-error" role="alert">{formError}</p>}
      <button type="submit" disabled={creating}>{creating ? "Creating…" : "Create trip"}</button>
    </form>
    {error && <p className="notice" role="alert">{error}</p>}
    {!list && !error && <p className="notice" role="status">Loading your trips…</p>}
    {list?.items.length === 0 && <p className="notice">No trips yet. Create one above, or <Link href="/explore">explore public trips</Link> to clone.</p>}
    {list && list.items.length > 0 && <ul className="booking-list">{list.items.map((trip) => <li key={trip.id} className="notice booking-row">
      <div>
        <h2><Link href={`/trips/${trip.id}`}>{trip.title}</Link></h2>
        <p className="muted">{trip.countryNames.join(", ")} · starts {trip.startDate} · {trip.dayCount} {trip.dayCount === 1 ? "day" : "days"}</p>
        <p className="muted">Updated {new Date(trip.updatedAt).toLocaleString()}</p>
      </div>
      <div className="booking-row-side">
        <span className="badge">{trip.visibility === "public" ? "Public" : "Private"}</span>
        <Link href={`/trips/${trip.id}`}>Edit</Link>
        <button type="button" className="link-button danger-link" onClick={() => { setDeleting(trip); dialog.current?.showModal(); }}>Delete</button>
      </div>
    </li>)}</ul>}
    {list && list.totalPages > 1 && <nav className="pager" aria-label="Pages">
      {page > 1 ? <Link href={`/trips?page=${page - 1}`}>Previous</Link> : <span />}
      <span>Page {list.page} of {list.totalPages}</span>
      {page < list.totalPages ? <Link href={`/trips?page=${page + 1}`}>Next</Link> : <span />}
    </nav>}
    <dialog ref={dialog} aria-labelledby="delete-trip-title">
      <h2 id="delete-trip-title">Delete “{deleting?.title}”?</h2>
      <p>All its days, activities, images and budget entries are removed. Copies others cloned stay theirs. This cannot be undone.</p>
      <div className="account-actions">
        <button type="button" className="danger-button" onClick={remove}>Yes, delete trip</button>
        <button type="button" onClick={() => dialog.current?.close()}>Keep trip</button>
      </div>
    </dialog>
  </section>;
}
