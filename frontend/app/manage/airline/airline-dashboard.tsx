"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Airport } from "../../../lib/backend";
import { money } from "../../../lib/money";
import { manage, tiersError, uploadImage, useModerator, type Tier } from "../../../lib/moderator";
import { toMinor } from "../../../lib/trips";
import { ConfirmButton } from "../../_components/confirm-button";
import { TierEditor } from "../../_components/tier-editor";
import { statusNames, type Airline, type ManagedFlight } from "./types";

type FlightList = { items: ManagedFlight[]; page: number; totalPages: number; totalItems: number };

/** The airline endpoints answer with Mongo's _id; the page uses id. */
async function loadAirline(id: string): Promise<Airline> {
  const airline = await manage<Airline & { _id?: string }>(`/api/airlines/${id}`);
  return { ...airline, id: airline._id ?? airline.id ?? id };
}

/** FLT-01, FLT-08, FLT-09: airline profile, logo, baggage pricing and cancellation tiers. */
function AirlineProfile({ airline, onSaved }: { airline: Airline; onSaved: (airline: Airline) => void }) {
  const [name, setName] = useState(airline.name);
  const [code, setCode] = useState(airline.code);
  const [bagPrice, setBagPrice] = useState(airline.extraBaggagePolicy ? (airline.extraBaggagePolicy.pricePerBagMinorUnits / 100).toFixed(2) : "");
  const [maxBags, setMaxBags] = useState(String(airline.extraBaggagePolicy?.maxExtraBagsPerPassenger ?? 0));
  const [tiers, setTiers] = useState<Tier[]>(airline.cancellationTiers.map((t) => ({ days: t.daysBeforeDeparture, refundPercentage: t.refundPercentage })));
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const run = async (work: () => Promise<unknown>, done: string) => {
    setError(""); setMessage("");
    try { await work(); onSaved(await loadAirline(airline.id)); setMessage(done); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "That did not work."); }
  };

  function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !code.trim() || code.trim().length > 20) return setError("Enter a name and an airline code (up to 20 characters).");
    void run(() => manage(`/api/airlines/${airline.id}`, "PATCH", { name: name.trim(), code: code.trim().toUpperCase() }), "Profile saved.");
  }
  function saveBaggage(event: FormEvent) {
    event.preventDefault();
    const price = toMinor(bagPrice, "EGP");
    const bags = Number(maxBags);
    if (!price || price < 1 || !Number.isInteger(bags) || bags < 0) return setError("Enter a positive bag price and a whole number of extra bags.");
    void run(() => manage(`/api/airlines/${airline.id}/baggage-policy`, "PUT", { pricePerBagMinorUnits: price, maxExtraBagsPerPassenger: bags }), "Baggage pricing saved.");
  }
  function saveTiers(event: FormEvent) {
    event.preventDefault();
    const issue = tiersError(tiers);
    if (issue) return setError(issue);
    void run(() => manage(`/api/airlines/${airline.id}/cancellation-policy`, "PUT", { cancellationTiers: tiers.map((t) => ({ daysBeforeDeparture: t.days, refundPercentage: t.refundPercentage })) }), "Cancellation tiers saved.");
  }

  return <section className="notice" aria-labelledby="airline-profile">
    <h2 id="airline-profile">Airline profile</h2>
    <div className="logo-row">
      {airline.logoUrl ? <img src={airline.logoUrl} alt={`${airline.name} logo`} className="provider-logo" /> : <div className="provider-logo placeholder" aria-hidden="true">{airline.code}</div>}
      <div className="inline-actions">
        <label className="link-button file-label">{airline.logoUrl ? "Replace logo" : "Upload logo"}
          <input type="file" accept="image/jpeg,image/png" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void run(() => uploadImage(`/api/airlines/${airline.id}/logo`, file, "PUT"), "Logo saved."); }} />
        </label>
        {airline.logoUrl && <ConfirmButton label="Remove logo" title="Remove the logo?" message="Travelers will see the airline code instead." confirmLabel="Remove logo"
          onConfirm={async () => { await manage(`/api/airlines/${airline.id}/logo`, "DELETE", { confirm: true }); onSaved(await loadAirline(airline.id)); }} />}
      </div>
    </div>
    <form className="booking-grid" onSubmit={saveProfile}>
      <label className="auth-field">Name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="auth-field">Code<input value={code} maxLength={20} onChange={(event) => setCode(event.target.value)} /></label>
      <div className="account-actions wide"><button type="submit">Save profile</button></div>
    </form>
    <h3>Extra baggage</h3>
    <form className="booking-grid" onSubmit={saveBaggage}>
      <label className="auth-field">Price per extra bag (EGP)<input inputMode="decimal" value={bagPrice} onChange={(event) => setBagPrice(event.target.value)} /></label>
      <label className="auth-field">Extra bags per passenger<input type="number" min="0" value={maxBags} onChange={(event) => setMaxBags(event.target.value)} /></label>
      <div className="account-actions wide"><button type="submit">Save baggage pricing</button></div>
    </form>
    <h3>Cancellation refunds</h3>
    <form onSubmit={saveTiers}>
      <TierEditor tiers={tiers} onChange={setTiers} unit="Days before departure" />
      <button type="submit">Save tiers</button>
    </form>
    {error && <p className="field-error" role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
  </section>;
}

/** FLT-03: a new flight with official airports and local times. */
function NewFlight({ airports, onCreated }: { airports: Airport[]; onCreated: (id: string) => void }) {
  const [form, setForm] = useState({ flightNumber: "", from: "", to: "", departure: "", arrival: "" });
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm({ ...form, [key]: event.target.value });

  async function create(event: FormEvent) {
    event.preventDefault();
    const issue = !form.flightNumber.trim() ? "Enter a flight number." : !form.from || !form.to ? "Choose both airports."
      : form.from === form.to ? "Choose two different airports." : !form.departure || !form.arrival ? "Enter departure and arrival times."
      : form.departure < new Date().toISOString().slice(0, 16) ? "Departure must be in the future." : "";
    if (issue) return setError(issue);
    setError("");
    try {
      // The flight endpoints answer with Mongo's _id.
      const flight = await manage<{ _id: string }>("/api/flights", "POST", {
        flightNumber: form.flightNumber.trim().toUpperCase(), departureAirportId: form.from, arrivalAirportId: form.to,
        departureLocalDateTime: form.departure, arrivalLocalDateTime: form.arrival,
      });
      onCreated(flight._id);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not create the flight."); }
  }

  return <form className="notice booking-grid" onSubmit={create} aria-labelledby="new-flight">
    <h3 id="new-flight" className="wide">New flight</h3>
    <label className="auth-field">Flight number<input value={form.flightNumber} onChange={set("flightNumber")} placeholder="NA305" /></label>
    <label className="auth-field">From<select value={form.from} onChange={set("from")}><option value="">Choose</option>{airports.map((a) => <option key={a._id} value={a._id}>{a.iataCode} · {a.name}</option>)}</select></label>
    <label className="auth-field">To<select value={form.to} onChange={set("to")}><option value="">Choose</option>{airports.map((a) => <option key={a._id} value={a._id}>{a.iataCode} · {a.name}</option>)}</select></label>
    <label className="auth-field">Departs (local time at origin)<input type="datetime-local" value={form.departure} onChange={set("departure")} /></label>
    <label className="auth-field">Arrives (local time at destination)<input type="datetime-local" value={form.arrival} onChange={set("arrival")} /></label>
    {error && <p className="field-error wide" role="alert">{error}</p>}
    <div className="account-actions wide"><button type="submit">Create flight</button><span className="muted">Add cabins on the next page.</span></div>
  </form>;
}

export function AirlineDashboard({ airports, status, page }: { airports: Airport[]; status: string; page: number }) {
  const { account, providerId, error } = useModerator("airline_moderator", "/manage/airline");
  const [airline, setAirline] = useState<Airline>();
  const [flights, setFlights] = useState<FlightList>();
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    if (!providerId) return;
    try {
      const [profile, list] = await Promise.all([
        loadAirline(providerId),
        manage<FlightList>(`/api/airlines/${providerId}/flights?status=${status}&page=${page}`),
      ]);
      setAirline(profile);
      setFlights(list);
    } catch (caught) { setLoadError(caught instanceof Error ? caught.message : "Could not load your airline."); }
  }, [providerId, status, page]);
  useEffect(() => { void load(); }, [load]);

  if (error || loadError) return <p className="notice" role="alert">{error || loadError}</p>;
  if (!account || !airline) return <p className="notice" role="status">Loading your airline…</p>;

  return <section className="booking-panel">
    <p className="eyebrow">Airline moderator · {account.name}</p>
    <h1>{airline.name} <span className="muted">({airline.code})</span></h1>
    {!airline.isActive && <p className="notice" role="status">An administrator deactivated this airline: its flights are hidden from search.</p>}
    <AirlineProfile airline={airline} onSaved={setAirline} />
    <h2>Flights</h2>
    <nav className="tabs" aria-label="Flight status">
      {Object.entries(statusNames).map(([value, label]) => <Link key={value} href={`/manage/airline?status=${value}`} aria-current={value === status ? "page" : undefined}>{label}</Link>)}
    </nav>
    {flights?.items.length === 0 && <p className="notice">No {statusNames[status as keyof typeof statusNames].toLowerCase()} flights.</p>}
    {flights && flights.items.length > 0 && <ul className="booking-list">{flights.items.map((flight) => <li key={flight.id} className="notice booking-row">
      <div>
        <h3><Link href={`/manage/airline/flights/${flight.id}`}>{flight.flightNumber} · {flight.departureAirport.iataCode} → {flight.arrivalAirport.iataCode}</Link></h3>
        <p className="muted">Departs {flight.departureLocalDateTime.replace("T", " ")} · arrives {flight.arrivalLocalDateTime.replace("T", " ")} (local)</p>
        <p className="muted">{flight.cabins.map((cabin) => `${cabin.cabinClass.replace("_", " ")}: ${cabin.remainingSeats}/${cabin.totalSeats} left, ${money(cabin.priceMinorUnits)}`).join(" · ") || "No cabins yet"}</p>
      </div>
      <div className="booking-row-side">
        <span className={`badge status-${flight.status === "scheduled" ? "confirmed" : flight.status === "cancelled" ? "cancelled" : "completed"}`}>{statusNames[flight.status]}</span>
        <Link href={`/manage/airline/flights/${flight.id}`}>Manage</Link>
      </div>
    </li>)}</ul>}
    {flights && flights.totalPages > 1 && <nav className="pager" aria-label="Pages">
      {page > 1 ? <Link href={`/manage/airline?status=${status}&page=${page - 1}`}>Previous</Link> : <span />}
      <span>Page {flights.page} of {flights.totalPages}</span>
      {page < flights.totalPages ? <Link href={`/manage/airline?status=${status}&page=${page + 1}`}>Next</Link> : <span />}
    </nav>}
    <NewFlight airports={airports} onCreated={(id) => { window.location.href = `/manage/airline/flights/${id}`; }} />
  </section>;
}
