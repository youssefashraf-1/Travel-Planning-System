"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Airport } from "../../../lib/backend";
import { addDays, type City, type Country } from "../../../lib/hotels";
import { loginPath } from "../../../lib/intent";
import { money } from "../../../lib/money";
import { ApiError } from "../../../lib/payments";
import { categoryLabels, MAX_DAYS, tripRequest, type BudgetSummary, type CategoryTotals, type Trip } from "../../../lib/trips";
import { CountryPicker } from "../my-trips";
import { BookingLinker } from "./linked-bookings";
import { DayCard } from "./day-card";

const errorText = (caught: unknown, fallback: string) => (caught instanceof ApiError ? caught.message : fallback);

/** ITN-14 to ITN-18: totals by category, day and city group in one currency. */
function BudgetPanel({ trip, currencies, preferred }: { trip: Trip; currencies: string[]; preferred?: string }) {
  const [currency, setCurrency] = useState(preferred ?? "EGP");
  const [summary, setSummary] = useState<BudgetSummary>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setError("");
    tripRequest<BudgetSummary>(`/api/itineraries/${trip.id}/budget-summary?currency=${currency}`)
      .then((loaded) => { if (active) setSummary(loaded); })
      .catch((caught) => { if (active) { setSummary(undefined); setError(errorText(caught, "Exchange rates are unavailable right now. Try again later.")); } });
    return () => { active = false; };
  }, [trip, currency]);

  const categories = Object.keys(categoryLabels) as (keyof CategoryTotals)[];
  return <section className="notice budget-panel" aria-labelledby="budget-title">
    <h2 id="budget-title">Budget</h2>
    <label className="auth-field inline-field">Show totals in<select value={currency} onChange={(event) => setCurrency(event.target.value)}>
      {currencies.map((code) => <option key={code}>{code}</option>)}
    </select></label>
    {error && <p className="field-error" role="alert">{error}</p>}
    {summary && <>
      <p className="budget-total">{money(summary.totalMinorUnits, summary.currency)}</p>
      <p className="muted">Converted with exchange rates of {summary.rateDate}{summary.ratesAreCached ? " (latest saved rates, today's could not be fetched)" : ""}. Bookings themselves are always charged in EGP.</p>
      <dl className="booking-totals">{categories.map((key) => <div key={key} className="total-row">
        <dt>{categoryLabels[key]}</dt><dd>{money(summary.byCategory[key], summary.currency)}</dd>
      </div>)}</dl>
      {summary.byDay.length > 0 && <details>
        <summary>Totals by day</summary>
        <table className="room-table"><thead><tr><th scope="col">Day</th><th scope="col">City</th><th scope="col">Total</th></tr></thead>
          <tbody>{summary.byDay.map((day) => <tr key={day.dayId}><td data-label="Day">{day.number} · {day.date}</td><td data-label="City">{day.cityName}</td><td data-label="Total">{money(day.totalMinorUnits, summary.currency)}</td></tr>)}</tbody>
        </table>
      </details>}
    </>}
  </section>;
}

/** ITN-26: flight search from a chosen airport to the first city, with the trip's dates. */
function FlightLink({ trip, airports }: { trip: Trip; airports: Airport[] }) {
  const [origin, setOrigin] = useState("");
  const first = trip.days[0];
  const destination = first && airports.find((airport) => airport.cityId === first.cityId);
  if (!first) return null;
  if (!destination) return <p className="muted">No airport is listed for {first.cityName}, so flights cannot be searched from here.</p>;
  const last = trip.days[trip.days.length - 1];
  const query = new URLSearchParams({
    trip: trip.days.length > 1 ? "round_trip" : "one_way", from: origin, to: destination.iataCode, date: first.date,
    ...(trip.days.length > 1 ? { returnDate: last.date } : {}), adults: "1", children: "0", infants: "0", sortBy: "price",
  });
  return <form className="inline-form" onSubmit={(event) => event.preventDefault()}>
    <label className="auth-field inline-field">Fly from<select value={origin} onChange={(event) => setOrigin(event.target.value)}>
      <option value="">Choose your airport</option>
      {airports.filter((airport) => airport.iataCode !== destination.iataCode).map((airport) => <option key={airport._id} value={airport.iataCode}>{airport.iataCode} · {airport.name}</option>)}
    </select></label>
    {origin ? <Link className="booking-link" href={`/flights?${query}`}>Search flights to {destination.iataCode}</Link> : <span className="muted">to {destination.iataCode} ({first.cityName}), {first.date}{trip.days.length > 1 ? ` – ${last.date}` : ""}</span>}
  </form>;
}

export function TripEditor({ id, countries, cities, airports, currencies }: { id: string; countries: Country[]; cities: City[]; airports: Airport[]; currencies: string[] }) {
  const router = useRouter();
  const [trip, setTrip] = useState<Trip>();
  const [preferred, setPreferred] = useState<string>();
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [startDate, setStartDate] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [message, setMessage] = useState("");

  const reload = useCallback(async () => {
    try {
      setTrip(await tripRequest(`/api/itineraries/${id}`));
      setError("");
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) return router.replace(loginPath(`/trips/${id}`, true));
      setError(errorText(caught, "Could not load this trip."));
    }
  }, [id, router]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    tripRequest<{ preferredCurrency?: string }>("/api/users/me").then((profile) => setPreferred(profile.preferredCurrency)).catch(() => undefined);
  }, []);

  const apply = (next: Trip) => { setTrip(next); setError(""); };

  async function saveDetails(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || title.trim().length > 100) return setError("The title is required, up to 100 characters.");
    if (!codes.length) return setError("Choose at least one country.");
    try {
      apply(await tripRequest(`/api/itineraries/${id}`, "PATCH", { title: title.trim(), countryCodes: codes, startDate }));
      setEditing(false);
    } catch (caught) { setError(errorText(caught, "Could not save the trip.")); }
  }

  async function setVisibility(visibility: "public" | "private") {
    try {
      apply(await tripRequest(`/api/itineraries/${id}`, "PATCH", { visibility }));
      setMessage(visibility === "public" ? "Your trip is public: anyone can find, view and clone it." : "Your trip is private again: only you can see it.");
    } catch (caught) { setError(errorText(caught, "Could not change who can see the trip.")); }
  }

  async function addDay(event: FormEvent) {
    event.preventDefault();
    if (!newCity) return setError("Choose a city for the new day.");
    try {
      apply(await tripRequest(`/api/itineraries/${id}/days`, "POST", { cityId: newCity, ...(newNotes.trim() ? { notes: newNotes.trim() } : {}) }));
      setNewNotes("");
    } catch (caught) { setError(errorText(caught, "Could not add the day.")); }
  }

  if (!trip) return <p className="notice" role={error ? "alert" : "status"}>{error || "Loading your trip…"}</p>;
  const tripCities = cities.filter((city) => trip.countryCodes.includes(city.countryCode));
  const shared = { trip, cities, currencies, onTrip: apply, reload };

  return <section className="booking-panel trip-editor">
    <p className="eyebrow"><Link href="/trips">My trips</Link></p>
    {editing ? <form className="notice auth-form" onSubmit={saveDetails}>
      <label className="auth-field">Title<input value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} /></label>
      <CountryPicker countries={countries} value={codes} onChange={setCodes} />
      <label className="auth-field">Start date<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} /></label>
      <p className="muted">Changing the start date moves every day's date with it.</p>
      <div className="account-actions"><button type="submit">Save details</button><button type="button" onClick={() => setEditing(false)}>Cancel</button></div>
    </form> : <>
      <h1>{trip.title}</h1>
      <p>{trip.countryNames.join(", ")} · {trip.startDate}{trip.endDate && trip.endDate !== trip.startDate ? ` to ${trip.endDate}` : ""} · {trip.dayCount} {trip.dayCount === 1 ? "day" : "days"} · <span className="badge">{trip.visibility === "public" ? "Public" : "Private"}</span></p>
      {trip.clonedFrom && <p className="muted">Based on a trip by <Link href={`/authors/${trip.clonedFrom.originalAuthorId}`}>{trip.clonedFrom.originalAuthorName}</Link>.</p>}
      <div className="account-actions">
        <button type="button" onClick={() => { setTitle(trip.title); setCodes(trip.countryCodes); setStartDate(trip.startDate); setEditing(true); }}>Edit details</button>
        {trip.visibility === "private"
          ? <button type="button" onClick={() => setVisibility("public")}>Make public</button>
          : <><button type="button" onClick={() => setVisibility("private")}>Make private</button><Link href={`/explore/${trip.id}`}>View public page</Link></>}
        <a href={`/api/itineraries/${trip.id}/pdf`} download={`${trip.title}.pdf`}>Download PDF</a>
      </div>
    </>}
    {message && <p className="notice" role="status">{message}</p>}
    {error && <p className="notice" role="alert">{error}</p>}

    <div className="trip-layout">
      <div>
        {trip.groups.length > 0 && <section className="notice" aria-labelledby="route-title">
          <h2 id="route-title">Route</h2>
          <ol className="plain-list route">{trip.groups.map((group) => {
            const hotels = new URLSearchParams({ where: `city:${group.cityId}`, checkIn: group.startDate, checkOut: addDays(group.endDate, 1), guests: "2", rooms: "1" });
            return <li key={group.number}>
              <strong>{group.cityName}</strong> · day {group.firstDay}{group.dayCount > 1 ? `–${group.lastDay}` : ""} ({group.dayCount} {group.dayCount === 1 ? "day" : "days"}, {group.startDate} to {group.endDate})
              {" · "}<Link href={`/hotels?${hotels}`}>Find hotels</Link>
            </li>;
          })}</ol>
          <h3>Flights</h3>
          <FlightLink trip={trip} airports={airports} />
        </section>}

        {trip.days.length > 0 && <BookingLinker trip={trip} onTrip={apply} />}

        {trip.groups.map((group) => <section key={group.number} className="city-group" aria-label={`${group.cityName}, days ${group.firstDay} to ${group.lastDay}`}>
          <h2 className="group-title">{group.cityName} <span className="muted">· {group.dayCount} {group.dayCount === 1 ? "day" : "days"}</span></h2>
          {trip.days.filter((day) => day.number >= group.firstDay && day.number <= group.lastDay).map((day) => <DayCard key={day.id} day={day} {...shared} />)}
        </section>)}

        {trip.days.length < MAX_DAYS ? <form className="notice booking-grid" onSubmit={addDay} aria-label="Add a day">
          <h2 className="wide">Add day {trip.days.length + 1}{trip.days.length ? ` · ${addDays(trip.startDate, trip.days.length)}` : ` · ${trip.startDate}`}</h2>
          <label className="auth-field">City<select value={newCity} onChange={(event) => setNewCity(event.target.value)}>
            <option value="">Choose a city</option>
            {tripCities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
          </select></label>
          <label className="auth-field">Notes (optional)<input value={newNotes} onChange={(event) => setNewNotes(event.target.value)} /></label>
          <div className="account-actions wide"><button type="submit">Add day</button></div>
        </form> : <p className="notice">This trip has the maximum of {MAX_DAYS} days.</p>}
      </div>
      <aside><BudgetPanel trip={trip} currencies={currencies} preferred={preferred} /></aside>
    </div>
  </section>;
}
