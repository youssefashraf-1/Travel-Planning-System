"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { statusLabel, type BookingStatus } from "../../../lib/flight-booking";
import { addDays, today, type City, type HotelDetails } from "../../../lib/hotels";
import { money } from "../../../lib/money";
import { manage, useModerator } from "../../../lib/moderator";
import { HotelProfile } from "./hotel-profile";
import { HotelReviewReplies } from "./hotel-review-replies";
import { HotelRooms, type ManagedRoom } from "./hotel-rooms";

type Tab = "profile" | "rooms" | "calendar" | "reservations" | "reviews";
type Calendar = { fromDate: string; untilDate: string; rooms: { roomId: string; label: string; days: { date: string; status: string; reference?: string }[] }[] };
type Reservations = { items: { id: string; reference?: string; status: BookingStatus; guestName: string; checkInDate: string; checkOutDate: string; rooms: { label: string; adults: number; children: number }[]; totalMinorUnits: number; currency: string }[]; page: number; totalPages: number; totalItems: number };
const dayLabel: Record<string, string> = { available: "Available", booked: "Booked", held: "Held", blocked: "Blocked", not_bookable: "Closed", inactive: "Inactive" };

/** HTL-08: each room's status per day, with the booking reference. */
function RoomCalendar({ hotelId }: { hotelId: string }) {
  const [from, setFrom] = useState(today());
  const [until, setUntil] = useState(addDays(today(), 14));
  const [calendar, setCalendar] = useState<Calendar>();
  const [error, setError] = useState("");
  const load = useCallback(async (event?: FormEvent) => {
    event?.preventDefault();
    setError("");
    try { setCalendar(await manage<Calendar>(`/api/hotels/${hotelId}/availability?fromDate=${from}&untilDate=${until}`)); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load the calendar."); }
  }, [hotelId, from, until]);
  // Load once with the default dates; later loads come from the form.
  const started = useRef(false);
  useEffect(() => { if (!started.current) { started.current = true; void load(); } }, [load]);

  return <section className="notice">
    <form className="inline-form" onSubmit={load}>
      <label className="auth-field inline-field">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
      <label className="auth-field inline-field">Until<input type="date" value={until} onChange={(e) => setUntil(e.target.value)} /></label>
      <button type="submit">Show</button><span className="muted">Up to 62 days.</span>
    </form>
    {error && <p className="field-error" role="alert">{error}</p>}
    {calendar && <div className="calendar-scroll"><table className="room-calendar">
      <thead><tr><th scope="col">Room</th>{calendar.rooms[0]?.days.map((day) => <th key={day.date} scope="col">{day.date.slice(5)}</th>)}</tr></thead>
      <tbody>{calendar.rooms.map((room) => <tr key={room.roomId}><th scope="row">{room.label}</th>{room.days.map((day) =>
        <td key={day.date} className={`day-${day.status}`} title={`${room.label} ${day.date}: ${dayLabel[day.status] ?? day.status}${day.reference ? ` ${day.reference}` : ""}`}>
          {day.reference ?? (dayLabel[day.status] ?? day.status).slice(0, 5)}
        </td>)}</tr>)}</tbody>
    </table></div>}
    <p className="muted">Booked cells show the reservation reference. Held = in a 10-minute payment hold.</p>
  </section>;
}

/** HTL-22: the hotel's reservations. */
function ReservationList({ hotelId }: { hotelId: string }) {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Reservations>();
  useEffect(() => {
    manage<Reservations>(`/api/hotels/${hotelId}/reservations?page=${page}${status ? `&status=${status}` : ""}`).then(setList).catch(() => setList(undefined));
  }, [hotelId, page, status]);
  return <section className="notice">
    <label className="auth-field inline-field">Status<select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
      <option value="">All</option>{["confirmed", "completed", "cancelled", "pending_payment", "expired"].map((s) => <option key={s} value={s}>{statusLabel[s as BookingStatus]}</option>)}
    </select></label>
    {list?.items.length === 0 && <p className="muted">No reservations.</p>}
    {list && list.items.length > 0 && <table className="room-table"><thead><tr><th scope="col">Reference</th><th scope="col">Guest</th><th scope="col">Stay</th><th scope="col">Rooms</th><th scope="col">Total</th><th scope="col">Status</th></tr></thead>
      <tbody>{list.items.map((r) => <tr key={r.id}>
        <td data-label="Reference">{r.reference ?? "—"}</td><td data-label="Guest">{r.guestName}</td><td data-label="Stay">{r.checkInDate} → {r.checkOutDate}</td>
        <td data-label="Rooms">{r.rooms.map((room) => `${room.label} (${room.adults}+${room.children})`).join(", ")}</td>
        <td data-label="Total">{money(r.totalMinorUnits, r.currency)}</td><td data-label="Status">{statusLabel[r.status]}</td>
      </tr>)}</tbody></table>}
    {list && list.totalPages > 1 && <nav className="pager" aria-label="Pages">
      <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}>Previous</button><span>Page {list.page} of {list.totalPages}</span>
      <button type="button" onClick={() => setPage(page + 1)} disabled={page >= list.totalPages}>Next</button>
    </nav>}
  </section>;
}

export function HotelDashboard({ tab, cities }: { tab: Tab; cities: City[] }) {
  const { account, providerId, error } = useModerator("hotel_moderator", `/manage/hotel`);
  const [hotel, setHotel] = useState<HotelDetails & { photos: { id: string; url: string }[] }>();
  const [rooms, setRooms] = useState<ManagedRoom[]>();
  const [loadError, setLoadError] = useState("");

  const load = useCallback(async () => {
    if (!providerId) return;
    try {
      const [profile, list] = await Promise.all([manage<typeof hotel>(`/api/hotels/${providerId}`), manage<ManagedRoom[]>(`/api/hotels/${providerId}/rooms`)]);
      setHotel(profile); setRooms(list);
    } catch (caught) { setLoadError(caught instanceof Error ? caught.message : "Could not load your hotel."); }
  }, [providerId]);
  useEffect(() => { void load(); }, [load]);

  if (error || loadError) return <p className="notice" role="alert">{error || loadError}</p>;
  if (!account || !hotel || !rooms) return <p className="notice" role="status">Loading your hotel…</p>;
  const tabs: [Tab, string][] = [["profile", "Profile and policies"], ["rooms", `Rooms (${rooms.length})`], ["calendar", "Room calendar"], ["reservations", "Reservations"], ["reviews", "Reviews"]];

  return <section className="booking-panel">
    <p className="eyebrow">Hotel moderator · {account.name}</p>
    <h1>{hotel.name}</h1>
    <p className="muted">{hotel.cityName}, {hotel.countryName} · <Link href={`/hotels/${hotel.id}`}>View public page</Link></p>
    {!hotel.isActive && <p className="notice" role="status">An administrator deactivated this hotel: it is hidden from search.</p>}
    <nav className="tabs" aria-label="Hotel dashboard">{tabs.map(([value, label]) => <Link key={value} href={`/manage/hotel?tab=${value}`} aria-current={value === tab ? "page" : undefined}>{label}</Link>)}</nav>
    {tab === "profile" && <HotelProfile hotel={hotel} cities={cities} reload={load} />}
    {tab === "rooms" && <HotelRooms hotelId={hotel.id} rooms={rooms} reload={load} />}
    {tab === "calendar" && <RoomCalendar hotelId={hotel.id} />}
    {tab === "reservations" && <ReservationList hotelId={hotel.id} />}
    {tab === "reviews" && <HotelReviewReplies hotelId={hotel.id} />}
  </section>;
}
