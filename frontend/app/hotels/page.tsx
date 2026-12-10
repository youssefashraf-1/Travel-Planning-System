import type { Metadata } from "next";
import Link from "next/link";
import { getBackend, listPlaces } from "../../lib/backend";
import { priceRange } from "../../lib/flight-search";
import { hotelSearchDefaults, hotelSortOptions, ratingText, stars, stayError, type HotelSearchResult, type HotelSearchValues } from "../../lib/hotels";
import { money } from "../../lib/money";
import { HotelSearchForm } from "./search-form";

export const metadata: Metadata = { title: "Hotels · Atlas", description: "Find hotels with rooms free for your whole stay." };

type Params = Record<string, string | string[] | undefined>;

/** HTL-11, HTL-12: public, dynamic search; availability changes per request. */
async function search(values: HotelSearchValues) {
  const [kind, place] = values.where.split(":");
  if (!place || (kind !== "city" && kind !== "country")) return { error: "Choose a city or country." };
  const issue = stayError(values.checkIn, values.checkOut, values.guests, values.rooms);
  if (issue) return { error: issue };
  const range = priceRange(values.minPrice, values.maxPrice);
  if (range.error) return { error: range.error };
  if (values.minRating && !["1", "2", "3", "4", "5"].includes(values.minRating)) return { error: "Choose a minimum rating from 1 to 5." };
  const sort = hotelSortOptions.find(([value]) => value === values.sort)?.[0];
  if (!sort) return { error: "Choose a valid sort order." };
  const [sortBy, sortOrder] = sort.split("-");
  const query = new URLSearchParams({
    [kind === "city" ? "cityId" : "countryCode"]: place,
    checkInDate: values.checkIn,
    checkOutDate: values.checkOut,
    guests: values.guests,
    rooms: values.rooms,
    sortBy,
    sortOrder,
    page: /^\d{1,4}$/.test(values.page) ? values.page : "1",
  });
  if (range.min !== undefined) query.set("minPriceMinorUnits", String(range.min));
  if (range.max !== undefined) query.set("maxPriceMinorUnits", String(range.max));
  if (values.minRating) query.set("minRating", values.minRating);
  try {
    return { result: await getBackend<HotelSearchResult>("/api/hotels/search", query) };
  } catch {
    return { error: "Hotel search is unavailable for this query. Check the dates or try again." };
  }
}

export default async function HotelsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const values = { ...hotelSearchDefaults };
  for (const key of Object.keys(values) as (keyof HotelSearchValues)[]) {
    const value = params[key];
    if (typeof value === "string") values[key] = value.trim();
  }
  const places = await listPlaces().catch(() => null);
  const searched = !!(values.where || values.checkIn);
  const outcome = places && searched ? await search(values) : null;
  const result = outcome?.result;
  const stay = new URLSearchParams({ checkIn: values.checkIn, checkOut: values.checkOut, guests: values.guests, rooms: values.rooms });
  const pageHref = (page: number) => {
    const query = new URLSearchParams(values);
    query.set("page", String(page));
    return `/hotels?${query}`;
  };

  return <>
    <h1>Hotels</h1>
    <p className="muted">Dates are in each hotel&apos;s local calendar. Prices are in EGP.</p>
    <HotelSearchForm key={JSON.stringify(values)} places={places} values={values} />
    {!places && <p className="notice" role="alert">The destination list is unavailable. Try again in a moment.</p>}
    {places && !searched && <p className="notice">Choose a destination and dates to see hotels with free rooms.</p>}
    {outcome?.error && <p className="notice" role="alert">{outcome.error}</p>}
    {result && <>
      <p role="status">{result.totalItems} {result.totalItems === 1 ? "hotel" : "hotels"} with rooms free for {result.nights} {result.nights === 1 ? "night" : "nights"}{values.minRating ? ` and rated ${values.minRating}+` : ""}.</p>
      {result.items.length === 0 && <p className="notice">No hotels match. Try other dates, fewer rooms or wider filters.</p>}
      <ul className="hotel-list">{result.items.map((hotel) => <li key={hotel.id} className="hotel-card">
        {hotel.photoUrl
          ? <img src={hotel.photoUrl} alt="" className="hotel-thumb" />
          : <div className="hotel-thumb placeholder" aria-hidden="true">{hotel.name.charAt(0)}</div>}
        <div className="hotel-card-body">
          <h2><Link href={`/hotels/${hotel.id}?${stay}`}>{hotel.name}</Link></h2>
          <p><span aria-label={`${hotel.starClass} star hotel`}>{stars(hotel.starClass)}</span> · {hotel.cityName} · {hotel.address}</p>
          <p className="muted">{ratingText(hotel.averageRating, hotel.ratingCount)}</p>
          {hotel.amenities.length > 0 && <p className="muted">{hotel.amenities.slice(0, 5).join(" · ")}</p>}
        </div>
        <div className="hotel-card-price">
          <span>From <strong>{money(hotel.cheapestNightlyPriceMinorUnits, result.currency)}</strong> / night</span>
          <span className="muted">{money(hotel.cheapestStayPriceMinorUnits, result.currency)} for the stay</span>
          <span className="muted">{hotel.freeRoomCount} {hotel.freeRoomCount === 1 ? "room" : "rooms"} free</span>
          <Link className="booking-link" href={`/hotels/${hotel.id}?${stay}`}>View rooms</Link>
        </div>
      </li>)}</ul>
      {result.totalPages > 1 && <nav className="pager" aria-label="Pages">
        {result.page > 1 ? <Link href={pageHref(result.page - 1)}>Previous</Link> : <span />}
        <span>Page {result.page} of {result.totalPages}</span>
        {result.page < result.totalPages ? <Link href={pageHref(result.page + 1)}>Next</Link> : <span />}
      </nav>}
    </>}
  </>;
}
