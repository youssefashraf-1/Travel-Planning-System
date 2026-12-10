"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { reportFieldError } from "../_components/form-validation";
import type { Airport } from "../../lib/backend";
import { cabinOptions, passengerError, priceRange, searchDefaults, sortOptions, type SearchValues } from "../../lib/flight-search";

const regions = new Intl.DisplayNames(["en"], { type: "region" });

export function SearchForm({ airports, values = searchDefaults }: { airports: Airport[]; values?: SearchValues }) {
  const [trip, setTrip] = useState(values.trip);
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    const form = event.currentTarget;
    if (value("from") === value("to")) return reportFieldError(form, "to", "Choose two different airports.");
    if (trip === "round_trip" && value("returnDate") < value("date")) {
      return reportFieldError(form, "returnDate", "Return date cannot be earlier than departure.");
    }
    const passengers = passengerError(value("adults"), value("children"), value("infants"));
    if (passengers) {
      const field = ["adults", "children", "infants"].find((name) => !/^\d+$/.test(value(name)) || !Number.isSafeInteger(Number(value(name))));
      return reportFieldError(form, field ?? (Number(value("adults")) < 1 ? "adults" : "infants"), passengers);
    }
    const prices = priceRange(value("minPrice"), value("maxPrice"));
    if (prices.error) {
      return reportFieldError(form, priceRange(value("minPrice"), "").error ? "minPrice" : "maxPrice", prices.error);
    }
    const query = new URLSearchParams();
    for (const [key, item] of data) query.set(key, String(item));
    startTransition(() => router.push(`/flights?${query}`));
  }

  return (
    <form action="/flights" className="search-form flight-search-form" aria-label="Flight search" onSubmit={check}>
      <label>Trip type<select aria-label="Trip type" name="trip" value={trip} onChange={(event) => setTrip(event.target.value)}>
        <option value="one_way">One way</option>
        <option value="round_trip">Round trip</option>
      </select></label>
      <AirportSelect label="From" name="from" value={values.from} airports={airports} />
      <AirportSelect label="To" name="to" value={values.to} airports={airports} />
      <label>Departure date<input type="date" name="date" defaultValue={values.date} required /></label>
      {trip === "round_trip" && <label>Return date<input type="date" name="returnDate" defaultValue={values.returnDate} required /></label>}
      <label>Adults (12+)<input type="number" name="adults" min="1" step="1" defaultValue={values.adults} required /></label>
      <label>Children (2–11)<input type="number" name="children" min="0" step="1" defaultValue={values.children} required /></label>
      <label>Infants (under 2)<input type="number" name="infants" min="0" step="1" defaultValue={values.infants} required /></label>
      <label>Cabin class<select aria-label="Cabin class" name="cabinClass" defaultValue={values.cabinClass}>
        <option value="">Any cabin</option>
        {cabinOptions.map(([id, name]) => <option value={id} key={id}>{name}</option>)}
      </select></label>
      <label>Minimum price (EGP)<input name="minPrice" type="text" inputMode="decimal" defaultValue={values.minPrice} /></label>
      <label>Maximum price (EGP)<input name="maxPrice" type="text" inputMode="decimal" defaultValue={values.maxPrice} /></label>
      <label>Sort by<select aria-label="Sort by" name="sortBy" defaultValue={values.sortBy}>
        {sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <button type="submit" disabled={!airports.length || pending}>Search flights</button>
      <p className="search-note muted">Price filters apply to the fare per adult or child, for each leg.</p>
      {pending && <p className="search-note" role="status">Searching flights…</p>}
    </form>
  );
}

function AirportSelect({ label, name, value, airports }: { label: string; name: string; value: string; airports: Airport[] }) {
  return <label>{label}<select aria-label={label} name={name} defaultValue={value} required disabled={!airports.length}>
    <option value="">Choose an airport</option>
    {airports.map((airport) => {
      const city = airport.cityId.split(/[-_]/).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
      return <option key={airport._id} value={airport.iataCode}>
        {airport.iataCode} · {city}, {regions.of(airport.countryCode) ?? airport.countryCode} · {airport.name}
      </option>;
    })}
  </select></label>;
}
