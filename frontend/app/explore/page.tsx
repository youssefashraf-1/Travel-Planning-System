import type { Metadata } from "next";
import Link from "next/link";
import { getBackend, listPlaces } from "../../lib/backend";
import type { PublicSearchResult } from "../../lib/trips";

export const metadata: Metadata = { title: "Explore trips · Atlas", description: "Public itineraries shared by Atlas travelers." };

type Params = Record<string, string | string[] | undefined>;
const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

/** ITN-21: public itinerary search; dynamic because results change with each publish. */
export default async function ExplorePage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const values = { keyword: text(params.keyword), countryCode: text(params.countryCode), cityId: text(params.cityId), minDays: text(params.minDays), maxDays: text(params.maxDays), page: text(params.page) || "1" };
  const query = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
  const [places, result] = await Promise.all([
    listPlaces().catch(() => null),
    getBackend<PublicSearchResult>("/api/itineraries/public/search", query).catch(() => null),
  ]);
  const pageHref = (page: number) => { const next = new URLSearchParams(query); next.set("page", String(page)); return `/explore?${next}`; };
  const badRange = values.minDays && values.maxDays && Number(values.minDays) > Number(values.maxDays);

  return <section className="booking-panel">
    <h1>Explore trips</h1>
    <p className="muted">Day-by-day plans other travelers made public. Clone one to make it your own.</p>
    <form className="search-form flight-search-form" action="/explore" aria-label="Search public trips">
      <label>Title, country or city<input name="keyword" defaultValue={values.keyword} maxLength={100} /></label>
      <label>Country<select name="countryCode" defaultValue={values.countryCode}>
        <option value="">Any country</option>
        {places?.countries.map((country) => <option key={country.code} value={country.code}>{country.name}</option>)}
      </select></label>
      <label>City<select name="cityId" defaultValue={values.cityId}>
        <option value="">Any city</option>
        {places?.cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
      </select></label>
      <label>Min days<input type="number" name="minDays" min="0" max="60" defaultValue={values.minDays} /></label>
      <label>Max days<input type="number" name="maxDays" min="0" max="60" defaultValue={values.maxDays} /></label>
      <button type="submit">Search trips</button>
    </form>
    {badRange && <p className="notice" role="alert">The minimum days cannot be more than the maximum.</p>}
    {!result && !badRange && <p className="notice" role="alert">Trip search is unavailable. Check the filters or try again.</p>}
    {result && <>
      <p role="status">{result.totalItems} public {result.totalItems === 1 ? "trip" : "trips"}</p>
      {result.items.length === 0 && <p className="notice">No public trips match. Try a wider search.</p>}
      <ul className="booking-list">{result.items.map((trip) => <li key={trip.id} className="notice booking-row">
        <div>
          <h2><Link href={`/explore/${trip.id}`}>{trip.title}</Link></h2>
          <p className="muted">{trip.cityNames.join(" → ") || trip.countryNames.join(", ")} · {trip.dayCount} {trip.dayCount === 1 ? "day" : "days"}</p>
          <p className="muted">By {trip.authorName}</p>
        </div>
        <div className="booking-row-side"><span>{trip.countryNames.join(", ")}</span><Link href={`/explore/${trip.id}`}>View trip</Link></div>
      </li>)}</ul>
      {result.totalPages > 1 && <nav className="pager" aria-label="Pages">
        {result.page > 1 ? <Link href={pageHref(result.page - 1)}>Previous</Link> : <span />}
        <span>Page {result.page} of {result.totalPages}</span>
        {result.page < result.totalPages ? <Link href={pageHref(result.page + 1)}>Next</Link> : <span />}
      </nav>}
    </>}
  </section>;
}
