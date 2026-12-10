"use client";

import { useRouter } from "next/navigation";
import { useTransition, type FormEvent } from "react";
import { reportFieldError } from "../_components/form-validation";
import { priceRange } from "../../lib/flight-search";
import { hotelSearchDefaults, hotelSortOptions, stayError, today, type City, type Country, type HotelSearchValues } from "../../lib/hotels";

/** HTL-11: where, when, how many guests and rooms; HTL-12 filters and sort. */
export function HotelSearchForm({ places, values = hotelSearchDefaults, action = "/hotels" }: {
  places: { countries: Country[]; cities: City[] } | null;
  values?: HotelSearchValues;
  action?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "").trim();
    const form = event.currentTarget;
    if (!value("where")) return reportFieldError(form, "where", "Choose a city or country.");
    const stay = stayError(value("checkIn"), value("checkOut"), value("guests"), value("rooms"));
    if (stay) {
      const field = value("checkOut") <= value("checkIn") ? "checkOut" : "rooms";
      return reportFieldError(form, field, stay);
    }
    const prices = priceRange(value("minPrice"), value("maxPrice"));
    if (prices.error) {
      return reportFieldError(form, priceRange(value("minPrice"), "").error ? "minPrice" : "maxPrice", prices.error);
    }
    const query = new URLSearchParams();
    for (const [key, item] of data) if (String(item)) query.set(key, String(item));
    startTransition(() => router.push(`${action}?${query}`));
  }

  const countries = places?.countries ?? [];
  return <form action={action} className="search-form flight-search-form" aria-label="Hotel search" onSubmit={check}>
    <label>Destination<select name="where" defaultValue={values.where} required disabled={!places}>
      <option value="">Choose a city or country</option>
      {countries.map((country) => <optgroup key={country.code} label={country.name}>
        <option value={`country:${country.code}`}>All of {country.name}</option>
        {places!.cities.filter((city) => city.countryCode === country.code).map((city) =>
          <option key={city.id} value={`city:${city.id}`}>{city.name}</option>)}
      </optgroup>)}
    </select></label>
    <label>Check-in<input type="date" name="checkIn" min={today()} defaultValue={values.checkIn} required /></label>
    <label>Check-out<input type="date" name="checkOut" min={today()} defaultValue={values.checkOut} required /></label>
    <label>Guests<input type="number" name="guests" min="1" max="60" step="1" defaultValue={values.guests} required /></label>
    <label>Rooms<input type="number" name="rooms" min="1" max="10" step="1" defaultValue={values.rooms} required /></label>
    <label>Min price per night (EGP)<input name="minPrice" inputMode="decimal" defaultValue={values.minPrice} /></label>
    <label>Max price per night (EGP)<input name="maxPrice" inputMode="decimal" defaultValue={values.maxPrice} /></label>
    <label>Minimum rating<select name="minRating" defaultValue={values.minRating}>
      <option value="">Any rating</option>
      {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating}{rating < 5 ? "+" : ""} stars</option>)}
    </select></label>
    <label>Sort by<select name="sort" defaultValue={values.sort}>
      {hotelSortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    <button type="submit" disabled={!places || pending}>Search hotels</button>
    <p className="search-note muted">Price filters use each hotel&apos;s cheapest free room per night. A rating filter leaves out unrated hotels.</p>
    {pending && <p className="search-note" role="status">Searching hotels…</p>}
  </form>;
}
