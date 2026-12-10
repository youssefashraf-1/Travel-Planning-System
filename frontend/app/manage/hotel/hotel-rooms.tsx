"use client";

import { useState, type FormEvent } from "react";
import { addDays, today } from "../../../lib/hotels";
import { money } from "../../../lib/money";
import { manage } from "../../../lib/moderator";
import { toMinor } from "../../../lib/trips";
import { ConfirmButton } from "../../_components/confirm-button";

type Range = { fromDate: string; untilDate: string };
export type ManagedRoom = {
  id: string; label: string; roomType: string; bedCount: number; maxOccupancy: number; nightlyPriceMinorUnits: number; isActive: boolean;
  bookableRanges: Range[]; blockedRanges: Range[];
};

function RangeList({ title, ranges, onRemove }: { title: string; ranges: Range[]; onRemove: (index: number) => Promise<void> }) {
  return <div>
    <h4>{title}</h4>
    {ranges.length === 0 ? <p className="muted">None.</p> : <ul className="plain-list">{ranges.map((range, index) => <li key={`${range.fromDate}-${index}`}>
      {range.fromDate} to {range.untilDate} <span className="muted">(last night {addDays(range.untilDate, -1)})</span>
      <span className="inline-actions"><ConfirmButton label="Remove" title={`Remove ${range.fromDate} – ${range.untilDate}?`} message="Refused if a reservation or hold uses these dates." confirmLabel="Remove range" onConfirm={() => onRemove(index)} /></span>
    </li>)}</ul>}
  </div>;
}

/** HTL-03 to HTL-07: one room, its details, availability, blocked dates and status. */
function RoomCard({ hotelId, room, reload }: { hotelId: string; room: ManagedRoom; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ label: room.label, roomType: room.roomType, bedCount: String(room.bedCount), maxOccupancy: String(room.maxOccupancy), price: (room.nightlyPriceMinorUnits / 100).toFixed(2) });
  const [range, setRange] = useState({ kind: "bookable", from: today(), until: addDays(today(), 30) });
  const [error, setError] = useState("");
  const base = `/api/hotels/${hotelId}/rooms/${room.id}`;
  const run = async (work: () => Promise<unknown>) => { setError(""); try { await work(); await reload(); } catch (caught) { setError(caught instanceof Error ? caught.message : "That did not work."); } };

  function save(event: FormEvent) {
    event.preventDefault();
    const price = toMinor(form.price, "EGP");
    if (!form.label.trim() || !form.roomType.trim()) return setError("Name/number and type are required.");
    if (!price || price < 1 || !(Number(form.bedCount) >= 1) || !(Number(form.maxOccupancy) >= 1)) return setError("Beds, capacity and price must be positive.");
    void run(async () => { await manage(base, "PATCH", { label: form.label.trim(), roomType: form.roomType.trim(), bedCount: Number(form.bedCount), maxOccupancy: Number(form.maxOccupancy), nightlyPriceMinorUnits: price }); setEditing(false); });
  }

  function addRange(event: FormEvent) {
    event.preventDefault();
    if (range.until <= range.from) return setError("The end date must be after the start date.");
    const next = { fromDate: range.from, untilDate: range.until };
    void run(() => range.kind === "bookable"
      ? manage(`${base}/availability`, "POST", next)
      : manage(`${base}/availability`, "PATCH", { blockedRanges: [...room.blockedRanges, next] }));
  }

  const removeRange = (kind: "bookableRanges" | "blockedRanges") => async (index: number) => {
    await manage(`${base}/availability`, "PATCH", { [kind]: room[kind].filter((_, i) => i !== index) });
    await reload();
  };

  return <article className="day-card" aria-labelledby={`room-${room.id}`}>
    <header className="day-header">
      <h3 id={`room-${room.id}`}>Room {room.label} · {room.roomType} {!room.isActive && <span className="badge status-cancelled">Inactive</span>}</h3>
      <div className="inline-actions">
        <button type="button" className="link-button" onClick={() => setEditing(!editing)}>Edit</button>
        <button type="button" className="link-button" onClick={() => void run(() => manage(base, "PATCH", { isActive: !room.isActive }))}>{room.isActive ? "Deactivate" : "Reactivate"}</button>
        <ConfirmButton label="Delete" title={`Delete room ${room.label}?`} message="Only rooms that were never reserved can be deleted. Deactivate the room instead to stop new bookings."
          onConfirm={async () => { await manage(base, "DELETE", { confirm: true }); await reload(); }} />
      </div>
    </header>
    <p>{room.bedCount} {room.bedCount === 1 ? "bed" : "beds"} · sleeps {room.maxOccupancy} · {money(room.nightlyPriceMinorUnits)} per night</p>
    {editing && <form className="booking-grid" onSubmit={save}>
      <label className="auth-field">Name or number<input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></label>
      <label className="auth-field">Type<input value={form.roomType} onChange={(e) => setForm({ ...form, roomType: e.target.value })} /></label>
      <label className="auth-field">Beds<input type="number" min="1" value={form.bedCount} onChange={(e) => setForm({ ...form, bedCount: e.target.value })} /></label>
      <label className="auth-field">Sleeps<input type="number" min="1" value={form.maxOccupancy} onChange={(e) => setForm({ ...form, maxOccupancy: e.target.value })} /></label>
      <label className="auth-field">Price per night (EGP)<input inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
      <p className="muted wide">Existing reservations keep the price they booked at.</p>
      <div className="account-actions wide"><button type="submit">Save room</button><button type="button" onClick={() => setEditing(false)}>Cancel</button></div>
    </form>}
    <div className="booking-grid">
      <RangeList title="Bookable dates" ranges={room.bookableRanges} onRemove={removeRange("bookableRanges")} />
      <RangeList title="Blocked dates" ranges={room.blockedRanges} onRemove={removeRange("blockedRanges")} />
    </div>
    <form className="booking-grid add-form" onSubmit={addRange}>
      <label className="auth-field">Add<select value={range.kind} onChange={(e) => setRange({ ...range, kind: e.target.value })}><option value="bookable">Bookable range</option><option value="blocked">Blocked dates</option></select></label>
      <label className="auth-field">From (first night)<input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
      <label className="auth-field">Until (day after last night)<input type="date" value={range.until} onChange={(e) => setRange({ ...range, until: e.target.value })} /></label>
      <div className="account-actions wide"><button type="submit">Add range</button></div>
    </form>
    {error && <p className="field-error" role="alert">{error}</p>}
  </article>;
}

export function HotelRooms({ hotelId, rooms, reload }: { hotelId: string; rooms: ManagedRoom[]; reload: () => Promise<void> }) {
  const [form, setForm] = useState({ label: "", roomType: "Double", bedCount: "1", maxOccupancy: "2", price: "" });
  const [error, setError] = useState("");

  async function add(event: FormEvent) {
    event.preventDefault();
    const price = toMinor(form.price, "EGP");
    if (!form.label.trim()) return setError("Enter the room name or number.");
    if (rooms.some((room) => room.label.toLowerCase() === form.label.trim().toLowerCase())) return setError("That room name or number is already used.");
    if (!price || price < 1 || !(Number(form.bedCount) >= 1) || !(Number(form.maxOccupancy) >= 1)) return setError("Beds, capacity and price must be positive.");
    setError("");
    try {
      await manage(`/api/hotels/${hotelId}/rooms`, "POST", { label: form.label.trim(), roomType: form.roomType.trim(), bedCount: Number(form.bedCount), maxOccupancy: Number(form.maxOccupancy), nightlyPriceMinorUnits: price });
      setForm({ ...form, label: "" });
      await reload();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not add the room."); }
  }

  return <>
    {rooms.map((room) => <RoomCard key={room.id} hotelId={hotelId} room={room} reload={reload} />)}
    <form className="notice booking-grid" onSubmit={add} aria-labelledby="new-room">
      <h2 id="new-room" className="wide">Add a room</h2>
      <label className="auth-field">Name or number<input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} /></label>
      <label className="auth-field">Type<input value={form.roomType} onChange={(e) => setForm({ ...form, roomType: e.target.value })} /></label>
      <label className="auth-field">Beds<input type="number" min="1" value={form.bedCount} onChange={(e) => setForm({ ...form, bedCount: e.target.value })} /></label>
      <label className="auth-field">Sleeps<input type="number" min="1" value={form.maxOccupancy} onChange={(e) => setForm({ ...form, maxOccupancy: e.target.value })} /></label>
      <label className="auth-field">Price per night (EGP)<input inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
      {error && <p className="field-error wide" role="alert">{error}</p>}
      <div className="account-actions wide"><button type="submit">Add room</button><span className="muted">Then add the dates it can be booked.</span></div>
    </form>
  </>;
}
