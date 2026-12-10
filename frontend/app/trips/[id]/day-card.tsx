"use client";

import { useState, type FormEvent } from "react";
import { withRenewal } from "../../../lib/auth";
import type { City } from "../../../lib/hotels";
import { money } from "../../../lib/money";
import { ApiError, readJson } from "../../../lib/payments";
import {
  categoryLabels, fromMinor, toMinor, tripDelete, tripRequest,
  type Activity, type BudgetCategory, type BudgetEntry, type Day, type Transport, type Trip,
} from "../../../lib/trips";
import { ConfirmButton } from "../../_components/confirm-button";
import { DayBookings } from "./linked-bookings";

type Shared = { trip: Trip; cities: City[]; currencies: string[]; onTrip: (trip: Trip) => void; reload: () => Promise<void> };
const errorText = (caught: unknown, fallback: string) => (caught instanceof ApiError ? caught.message : fallback);

function MoneyFields({ amount, currency, currencies, setAmount, setCurrency, label = "Cost" }: {
  amount: string; currency: string; currencies: string[]; setAmount: (v: string) => void; setCurrency: (v: string) => void; label?: string;
}) {
  return <>
    <label className="auth-field">{label}<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /></label>
    <label className="auth-field">Currency<select value={currency} onChange={(event) => setCurrency(event.target.value)}>
      {currencies.map((code) => <option key={code}>{code}</option>)}
    </select></label>
  </>;
}

/** ITN-10, ITN-12: one activity, editable, with up to 5 JPG/PNG images. */
function ActivityItem({ activity, currencies, onTrip, reload }: { activity: Activity } & Pick<Shared, "currencies" | "onTrip" | "reload">) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(activity.name);
  const [description, setDescription] = useState(activity.description);
  const [time, setTime] = useState(activity.localTime ?? "");
  const [amount, setAmount] = useState(activity.cost ? fromMinor(activity.cost.amountMinorUnits, activity.cost.currency) : "");
  const [currency, setCurrency] = useState(activity.cost?.currency ?? "EGP");
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    const minor = amount.trim() ? toMinor(amount, currency) : null;
    if (minor === undefined) return setError("Enter a non-negative amount, like 150 or 150.50.");
    try {
      onTrip(await tripRequest(`/api/activities/${activity.id}`, "PATCH", {
        name: name.trim(), description: description.trim(), localTime: time || null,
        cost: minor === null ? null : { amountMinorUnits: minor, currency },
      }));
      setEditing(false);
      setError("");
    } catch (caught) { setError(errorText(caught, "Could not save the activity.")); }
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) return setError("Use a JPG or PNG image.");
    if (file.size > 5 * 1024 * 1024) return setError("Images can be at most 5 MB.");
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("image", file);
      onTrip(await readJson<Trip>(await withRenewal(() => fetch(`/api/activities/${activity.id}/images`, { method: "POST", body: form })), "Could not upload the image."));
    } catch (caught) { setError(errorText(caught, "Could not upload the image.")); } finally { setUploading(false); }
  }

  if (editing) return <li className="activity"><form className="booking-grid" onSubmit={save}>
    <label className="auth-field">Name<input value={name} onChange={(event) => setName(event.target.value)} required /></label>
    <label className="auth-field">Time (optional)<input type="time" value={time} onChange={(event) => setTime(event.target.value)} /></label>
    <label className="auth-field wide">Description<input value={description} onChange={(event) => setDescription(event.target.value)} required /></label>
    <MoneyFields amount={amount} currency={currency} currencies={currencies} setAmount={setAmount} setCurrency={setCurrency} label="Cost (optional)" />
    {error && <p className="field-error wide" role="alert">{error}</p>}
    <div className="account-actions wide"><button type="submit">Save activity</button><button type="button" onClick={() => setEditing(false)}>Cancel</button></div>
  </form></li>;

  return <li className="activity">
    <p><strong>{activity.localTime ? `${activity.localTime} · ` : ""}{activity.name}</strong>{activity.cost && ` · ${money(activity.cost.amountMinorUnits, activity.cost.currency)}`}</p>
    <p className="muted">{activity.description}</p>
    {activity.images.length > 0 && <div className="activity-images">{activity.images.map((image) => <figure key={image.id}>
      <img src={image.url} alt={`${activity.name}`} />
      <ConfirmButton label="Remove" title="Remove this image?" message="The image is deleted from this activity." confirmLabel="Remove image"
        onConfirm={async () => { await tripDelete(`/api/activities/${activity.id}/images/${image.id}`); await reload(); }} />
    </figure>)}</div>}
    <div className="inline-actions">
      <button type="button" className="link-button" onClick={() => setEditing(true)}>Edit</button>
      {activity.images.length < 5 && <label className="link-button file-label">{uploading ? "Uploading…" : "Add image"}
        <input type="file" accept="image/jpeg,image/png" hidden disabled={uploading} onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ""; }} />
      </label>}
      <ConfirmButton label="Delete" title={`Delete “${activity.name}”?`} message="The activity and its images are removed." onConfirm={async () => { await tripDelete(`/api/activities/${activity.id}`); await reload(); }} />
    </div>
    {error && <p className="field-error" role="alert">{error}</p>}
  </li>;
}

/** ITN-14: a non-negative daily budget entry. */
function BudgetItem({ entry, currencies, onTrip, reload }: { entry: BudgetEntry } & Pick<Shared, "currencies" | "onTrip" | "reload">) {
  const [editing, setEditing] = useState(false);
  const [category, setCategory] = useState(entry.category);
  const [amount, setAmount] = useState(fromMinor(entry.amountMinorUnits, entry.currency));
  const [currency, setCurrency] = useState(entry.currency);
  const [description, setDescription] = useState(entry.description ?? "");
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    const minor = toMinor(amount, currency);
    if (minor === undefined) return setError("Enter a non-negative amount.");
    try {
      onTrip(await tripRequest(`/api/budgets/${entry.id}`, "PATCH", { category, amountMinorUnits: minor, currency, description: description.trim() || null }));
      setEditing(false);
    } catch (caught) { setError(errorText(caught, "Could not save the budget entry.")); }
  }

  if (editing) return <li><form className="booking-grid" onSubmit={save}>
    <label className="auth-field">Category<select value={category} onChange={(event) => setCategory(event.target.value as BudgetCategory)}>
      {(["food", "accommodation", "in_city_transport", "activities"] as const).map((key) => <option key={key} value={key}>{categoryLabels[key]}</option>)}
    </select></label>
    <MoneyFields amount={amount} currency={currency} currencies={currencies} setAmount={setAmount} setCurrency={setCurrency} label="Amount" />
    <label className="auth-field">Note (optional)<input value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    {error && <p className="field-error wide" role="alert">{error}</p>}
    <div className="account-actions wide"><button type="submit">Save</button><button type="button" onClick={() => setEditing(false)}>Cancel</button></div>
  </form></li>;

  return <li>
    {categoryLabels[entry.category]} · {money(entry.amountMinorUnits, entry.currency)}{entry.description && ` · ${entry.description}`}
    <span className="inline-actions">
      <button type="button" className="link-button" onClick={() => setEditing(true)}>Edit</button>
      <ConfirmButton label="Delete" title="Delete this budget entry?" message={`${categoryLabels[entry.category]}: ${money(entry.amountMinorUnits, entry.currency)} is removed from the budget.`}
        onConfirm={async () => { await tripDelete(`/api/budgets/${entry.id}`); await reload(); }} />
    </span>
  </li>;
}

function TransportItem({ transport, reload }: { transport: Transport } & Pick<Shared, "reload">) {
  return <li>
    {transport.mode}: {transport.fromCityName} → {transport.toCityName} · {money(transport.amountMinorUnits, transport.currency)}
    <span className="inline-actions">
      <ConfirmButton label="Delete" title="Delete this transport cost?" message={`${transport.mode} from ${transport.fromCityName} to ${transport.toCityName} is removed.`}
        onConfirm={async () => { await tripDelete(`/api/transport-costs/${transport.id}`); await reload(); }} />
    </span>
  </li>;
}

/** ITN-05 to ITN-16: one day of the trip and everything planned on it. */
export function DayCard({ day, trip, cities, currencies, onTrip, reload }: { day: Day } & Shared) {
  const tripCities = cities.filter((city) => trip.countryCodes.includes(city.countryCode));
  const [editing, setEditing] = useState(false);
  const [cityId, setCityId] = useState(day.cityId);
  const [notes, setNotes] = useState(day.notes ?? "");
  const [adding, setAdding] = useState<"" | "activity" | "budget" | "transport">("");
  const [error, setError] = useState("");
  // Add forms
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [time, setTime] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("EGP");
  const [category, setCategory] = useState<BudgetCategory>("food");
  const [mode, setMode] = useState("Train");
  const [fromCity, setFromCity] = useState(day.cityId);
  const [toCity, setToCity] = useState(cities.find((city) => city.id !== day.cityId)?.id ?? day.cityId);

  const run = async (work: () => Promise<Trip>, done?: () => void) => {
    setError("");
    try { onTrip(await work()); done?.(); } catch (caught) { setError(errorText(caught, "Could not save that.")); }
  };
  const reset = () => { setAdding(""); setName(""); setDescription(""); setTime(""); setAmount(""); };

  function saveDay(event: FormEvent) {
    event.preventDefault();
    void run(() => tripRequest(`/api/itineraries/${trip.id}/days/${day.id}`, "PATCH", { cityId, notes: notes.trim() || null }), () => setEditing(false));
  }

  function move(position: number) {
    void run(() => tripRequest(`/api/itineraries/${trip.id}/days/reorder`, "PATCH", { dayId: day.id, position }));
  }

  function add(event: FormEvent) {
    event.preventDefault();
    const minor = amount.trim() ? toMinor(amount, currency) : null;
    if (minor === undefined) return setError("Enter a non-negative amount, like 150 or 150.50.");
    if (adding === "activity") {
      if (!name.trim() || !description.trim()) return setError("An activity needs a name and a description.");
      return void run(() => tripRequest(`/api/itineraries/${trip.id}/days/${day.id}/activities`, "POST", {
        name: name.trim(), description: description.trim(), ...(time ? { localTime: time } : {}),
        ...(minor !== null ? { cost: { amountMinorUnits: minor, currency } } : {}),
      }), reset);
    }
    if (minor === null) return setError("Enter an amount.");
    if (adding === "budget") return void run(() => tripRequest(`/api/itineraries/${trip.id}/days/${day.id}/budgets`, "POST", {
      category, amountMinorUnits: minor, currency, ...(description.trim() ? { description: description.trim() } : {}),
    }), reset);
    if (fromCity === toCity) return setError("Choose two different cities.");
    return void run(() => tripRequest(`/api/itineraries/${trip.id}/transport-costs`, "POST", {
      dayId: day.id, mode: mode.trim(), fromCityId: fromCity, toCityId: toCity, amountMinorUnits: minor, currency,
    }), reset);
  }

  return <article className="day-card" aria-labelledby={`day-${day.id}`}>
    <header className="day-header">
      <h3 id={`day-${day.id}`}>Day {day.number} · {day.date} · {day.cityName}</h3>
      <div className="inline-actions">
        <button type="button" className="link-button" disabled={day.number === 1} onClick={() => move(day.number - 1)} aria-label={`Move day ${day.number} earlier`}>↑ Earlier</button>
        <button type="button" className="link-button" disabled={day.number === trip.days.length} onClick={() => move(day.number + 1)} aria-label={`Move day ${day.number} later`}>↓ Later</button>
        <button type="button" className="link-button" onClick={() => setEditing(!editing)}>Edit day</button>
        <ConfirmButton label="Delete day" title={`Delete day ${day.number}?`} message="Its activities, images, budget entries and transport costs are removed. Later days move up one date."
          onConfirm={async () => onTrip(await readJson<Trip>(await withRenewal(() => fetch(`/api/itineraries/${trip.id}/days/${day.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: true }) })), "Could not delete the day."))} />
      </div>
    </header>
    {editing ? <form className="booking-grid" onSubmit={saveDay}>
      <label className="auth-field">City<select value={cityId} onChange={(event) => setCityId(event.target.value)}>
        {tripCities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
      </select></label>
      <label className="auth-field wide">Notes<textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
      <div className="account-actions wide"><button type="submit">Save day</button><button type="button" onClick={() => setEditing(false)}>Cancel</button></div>
    </form> : day.notes && <p className="day-notes">{day.notes}</p>}
    <DayBookings trip={trip} day={day} onTrip={onTrip} />

    <h4>Activities</h4>
    {day.activities.length ? <ul className="plain-list">{day.activities.map((activity) => <ActivityItem key={activity.id} activity={activity} currencies={currencies} onTrip={onTrip} reload={reload} />)}</ul> : <p className="muted">No activities yet.</p>}
    {(day.budgetEntries.length > 0 || day.transportCosts.length > 0) && <h4>Budget</h4>}
    <ul className="plain-list">
      {day.budgetEntries.map((entry) => <BudgetItem key={entry.id} entry={entry} currencies={currencies} onTrip={onTrip} reload={reload} />)}
      {day.transportCosts.map((transport) => <TransportItem key={transport.id} transport={transport} reload={reload} />)}
    </ul>

    <div className="inline-actions">
      {(["activity", "budget", "transport"] as const).map((kind) => <button key={kind} type="button" className="link-button" aria-expanded={adding === kind}
        onClick={() => { setError(""); setAdding(adding === kind ? "" : kind); }}>
        + {kind === "activity" ? "Activity" : kind === "budget" ? "Daily budget" : "Intercity transport"}
      </button>)}
    </div>
    {adding && <form className="booking-grid add-form" onSubmit={add}>
      {adding === "activity" && <>
        <label className="auth-field">Name<input value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label className="auth-field">Time (optional)<input type="time" value={time} onChange={(event) => setTime(event.target.value)} /></label>
        <label className="auth-field wide">Description<input value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      </>}
      {adding === "budget" && <label className="auth-field">Category<select value={category} onChange={(event) => setCategory(event.target.value as BudgetCategory)}>
        {(["food", "accommodation", "in_city_transport", "activities"] as const).map((key) => <option key={key} value={key}>{categoryLabels[key]}</option>)}
      </select></label>}
      {adding === "transport" && <>
        <label className="auth-field">Mode<input value={mode} onChange={(event) => setMode(event.target.value)} placeholder="Train, bus, flight…" /></label>
        <label className="auth-field">From<select value={fromCity} onChange={(event) => setFromCity(event.target.value)}>{cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}</select></label>
        <label className="auth-field">To<select value={toCity} onChange={(event) => setToCity(event.target.value)}>{cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}</select></label>
      </>}
      <MoneyFields amount={amount} currency={currency} currencies={currencies} setAmount={setAmount} setCurrency={setCurrency}
        label={adding === "activity" ? "Cost (optional)" : "Amount"} />
      {adding === "budget" && <label className="auth-field">Note (optional)<input value={description} onChange={(event) => setDescription(event.target.value)} /></label>}
      <div className="account-actions wide"><button type="submit">Add</button><button type="button" onClick={reset}>Cancel</button></div>
    </form>}
    {error && <p className="field-error" role="alert">{error}</p>}
  </article>;
}
