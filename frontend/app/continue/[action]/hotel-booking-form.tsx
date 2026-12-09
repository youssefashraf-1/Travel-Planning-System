"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { apiRequest, errorMessages } from "../../../lib/auth";
import type { HotelDetails } from "../../../lib/hotels";
import { money } from "../../../lib/money";

type Choice = { adults: number; childAges: number[] };

/**
 * HTL-15 to HTL-18: pick several rooms in one hotel for the same dates,
 * place adults and children in each room, see each room's price and the
 * total, then hold all rooms together for 10 minutes.
 */
export function HotelBookingForm({ hotel, guests, rooms }: { hotel: HotelDetails; guests: number; rooms: number }) {
  const router = useRouter();
  const availability = hotel.availability!;
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [error, setError] = useState("");
  const [changed, setChanged] = useState(false);
  const [holding, setHolding] = useState(false);

  const selected = availability.rooms.filter((room) => choices[room.id]);
  const total = selected.reduce((sum, room) => sum + room.stayPriceMinorUnits, 0);
  const people = selected.reduce((sum, room) => sum + choices[room.id].adults + choices[room.id].childAges.length, 0);
  const adults = selected.reduce((sum, room) => sum + choices[room.id].adults, 0);

  const problems = useMemo(() => {
    const list: string[] = [];
    for (const room of selected) {
      const choice = choices[room.id];
      const count = choice.adults + choice.childAges.length;
      if (count === 0) list.push(`Room ${room.label} needs at least one guest.`);
      if (count > room.maxOccupancy) list.push(`Room ${room.label} sleeps at most ${room.maxOccupancy}.`);
    }
    if (selected.length && adults === 0) list.push("The reservation needs at least one adult.");
    return list;
  }, [selected, choices, adults]);

  function toggle(roomId: string, on: boolean) {
    setChoices((current) => {
      const next = { ...current };
      if (on) next[roomId] = { adults: 1, childAges: [] };
      else delete next[roomId];
      return next;
    });
  }

  function setAdults(roomId: string, value: number) {
    setChoices((current) => ({ ...current, [roomId]: { ...current[roomId], adults: Math.max(0, value) } }));
  }

  function setChildren(roomId: string, count: number) {
    setChoices((current) => {
      const ages = [...current[roomId].childAges];
      while (ages.length < count) ages.push(8);
      ages.length = Math.max(0, count);
      return { ...current, [roomId]: { ...current[roomId], childAges: ages } };
    });
  }

  function setAge(roomId: string, index: number, age: number) {
    setChoices((current) => {
      const ages = [...current[roomId].childAges];
      ages[index] = age;
      return { ...current, [roomId]: { ...current[roomId], childAges: ages } };
    });
  }

  async function hold(event: FormEvent) {
    event.preventDefault();
    if (!selected.length) return setError("Choose at least one room.");
    if (problems.length) return setError(problems.join(" "));
    setHolding(true);
    setError("");
    setChanged(false);
    try {
      const response = await apiRequest("/api/hotel-bookings", "POST", {
        hotelId: hotel.id,
        checkInDate: availability.checkInDate,
        checkOutDate: availability.checkOutDate,
        rooms: selected.map((room) => ({ roomId: room.id, ...choices[room.id] })),
      });
      if (response.status === 201) {
        const booking: { id: string } = await response.json();
        return router.push(`/hotel-bookings/${booking.id}`);
      }
      const message = (await errorMessages(response)).join(" ");
      if (response.status === 409) {
        // HTL-18: nothing was held; show the rooms that are free now.
        setChanged(true);
        setChoices({});
        setError(`${message || "Some of these rooms were just taken, so none were held."} Choose rooms again from the updated list.`);
        router.refresh();
      } else {
        setError(message || "Could not hold these rooms.");
      }
    } catch {
      setError("Could not reach the booking service. Try again.");
    } finally {
      setHolding(false);
    }
  }

  return <form className="booking-panel booking-form" onSubmit={hold}>
    <p className="eyebrow"><Link href={`/hotels/${hotel.id}?checkIn=${availability.checkInDate}&checkOut=${availability.checkOutDate}&guests=${guests}&rooms=${rooms}`}>← {hotel.name}</Link></p>
    <h1>Choose rooms and guests</h1>
    <p>{availability.checkInDate} to {availability.checkOutDate} · {availability.nights} {availability.nights === 1 ? "night" : "nights"} · searched for {guests} {guests === 1 ? "guest" : "guests"} in {rooms} {rooms === 1 ? "room" : "rooms"}</p>
    {availability.rooms.length === 0 && <p className="notice" role="alert">No rooms are free for these dates any more. <Link href={`/hotels/${hotel.id}`}>Choose other dates</Link></p>}
    {availability.rooms.map((room) => {
      const choice = choices[room.id];
      return <fieldset key={room.id} className="booking-fields room-choice" data-selected={!!choice}>
        <legend>
          <label className="consent"><input type="checkbox" checked={!!choice} onChange={(event) => toggle(room.id, event.target.checked)} />
            Room {room.label} · {room.roomType}</label>
        </legend>
        <p>{room.bedCount} {room.bedCount === 1 ? "bed" : "beds"} · sleeps {room.maxOccupancy} · {money(room.nightlyPriceMinorUnits, availability.currency)} per night · <strong>{money(room.stayPriceMinorUnits, availability.currency)}</strong> for the stay</p>
        {choice && <div className="booking-grid">
          <label className="auth-field">Adults<input type="number" min="0" max={room.maxOccupancy} value={choice.adults} onChange={(event) => setAdults(room.id, Number(event.target.value))} /></label>
          <label className="auth-field">Children (0–17)<input type="number" min="0" max={room.maxOccupancy} value={choice.childAges.length} onChange={(event) => setChildren(room.id, Number(event.target.value))} /></label>
          {choice.childAges.map((age, index) => <label key={index} className="auth-field">Child {index + 1} age
            <select value={age} onChange={(event) => setAge(room.id, index, Number(event.target.value))}>
              {Array.from({ length: 18 }, (_, years) => <option key={years} value={years}>{years}</option>)}
            </select>
          </label>)}
        </div>}
      </fieldset>;
    })}
    <section className="notice" aria-label="Reservation total">
      <dl className="booking-totals">
        {selected.map((room) => <div key={room.id} className="total-row"><dt>Room {room.label} ({choices[room.id].adults + choices[room.id].childAges.length} {choices[room.id].adults + choices[room.id].childAges.length === 1 ? "guest" : "guests"})</dt><dd>{money(room.stayPriceMinorUnits, availability.currency)}</dd></div>)}
        <dt><strong>Total for {selected.length} {selected.length === 1 ? "room" : "rooms"}, {people} {people === 1 ? "guest" : "guests"}</strong></dt><dd><strong>{money(total, availability.currency)}</strong></dd>
      </dl>
    </section>
    {problems.length > 0 && <ul className="field-error">{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}
    {error && <p className="notice" role="alert">{error}</p>}
    <div className="account-actions">
      <button type="submit" disabled={holding || !selected.length || problems.length > 0}>{holding ? "Holding rooms…" : "Hold rooms for 10 minutes"}</button>
      {changed && <button type="button" onClick={() => router.refresh()}>Refresh free rooms</button>}
    </div>
    <p className="muted">All selected rooms are held together, or none are. Prices are fixed when you hold them.</p>
  </form>;
}
