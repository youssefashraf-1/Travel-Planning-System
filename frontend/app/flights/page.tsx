import type { Metadata } from "next";
import { getBackend, listAirports, type Airport, type Flight, type Page } from "../../lib/backend";
import { cabinOptions, isCalendarDate, passengerError, priceRange, searchDefaults, sortOptions, type SearchValues } from "../../lib/flight-search";
import { FlightResults } from "./flight-results";
import { SearchForm } from "./search-form";

export const metadata: Metadata = { title: "Flights · Atlas", description: "Search flights by route and date, with local departure and arrival times." };

type Params = Record<string, string | string[] | undefined>;

async function search(values: SearchValues, airports: Airport[]) {
  const origin = airports.find(({ iataCode }) => iataCode === values.from);
  const arrival = airports.find(({ iataCode }) => iataCode === values.to);
  if (!origin || !arrival || origin._id === arrival._id) return { error: "Choose two different airports." };
  if (!isCalendarDate(values.date)) return { error: "Enter a valid departure date." };
  if (!["one_way", "round_trip"].includes(values.trip)) return { error: "Choose a trip type." };
  const roundTrip = values.trip === "round_trip";
  if (roundTrip && (!isCalendarDate(values.returnDate) || values.returnDate < values.date)) {
    return { error: "Choose a return date on or after departure." };
  }
  const issue = passengerError(values.adults, values.children, values.infants);
  if (issue) return { error: issue };
  if (values.cabinClass && !cabinOptions.some(([id]) => id === values.cabinClass)) return { error: "Choose a valid cabin class." };

  const range = priceRange(values.minPrice, values.maxPrice);
  if (range.error) return { error: range.error };
  if (!sortOptions.some(([value]) => value === values.sortBy)) return { error: "Choose a valid sort order." };

  const query = new URLSearchParams({
    departureAirportId: origin._id,
    arrivalAirportId: arrival._id,
    departureDate: values.date,
    adults: values.adults,
    children: values.children,
    infants: values.infants,
    sortBy: values.sortBy,
  });
  if (range.min !== undefined) query.set("minPriceMinorUnits", String(range.min));
  if (range.max !== undefined) query.set("maxPriceMinorUnits", String(range.max));
  if (roundTrip) query.set("returnDate", values.returnDate);
  if (values.cabinClass) query.set("cabinClass", values.cabinClass);
  try {
    const first = await getBackend<{ outbound: Page<Flight>; return?: Page<Flight> }>("/api/flights/search", query);
    const pages = Math.max(first.outbound.totalPages, first.return?.totalPages ?? 0);
    const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, index) => {
      const params = new URLSearchParams(query);
      params.set("page", String(index + 2));
      return getBackend<typeof first>("/api/flights/search", params);
    }));
    return {
      outbound: [first, ...rest].flatMap((result) => result.outbound.items),
      inbound: roundTrip ? [first, ...rest].flatMap((result) => result.return?.items ?? []) : undefined,
    };
  } catch {
    return { error: "Flight search is unavailable for this query. Check the dates or try again." };
  }
}

export default async function FlightsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const values = { ...searchDefaults };
  for (const key of Object.keys(values) as (keyof SearchValues)[]) {
    const value = params[key];
    if (typeof value === "string") values[key] = value.trim();
  }
  values.from = values.from.toUpperCase();
  values.to = values.to.toUpperCase();
  const query = new URLSearchParams(values).toString();
  const selected = [params.outboundId, params.returnId].map((id) => typeof id === "string" ? id : undefined);
  const airports = await listAirports().catch(() => null);
  const result = airports && (values.from || values.to || values.date) ? await search(values, airports) : null;

  return <>
    <h1>{result?.outbound ? `${values.from} → ${values.to}` : "Flights"}</h1>
    <p className="muted">Search dates and flight times are local to each airport.</p>
    <SearchForm key={`form:${JSON.stringify(values)}`} airports={airports ?? []} values={values} />
    {!airports && <p className="notice" role="alert">The airport directory is unavailable. Try again in a moment.</p>}
    {airports && !result && <p className="notice">Choose two airports and a departure date to see flights.</p>}
    {result?.error && <p className="notice" role="alert">{result.error}</p>}
    {result?.outbound && <FlightResults key={`results:${JSON.stringify(values)}`} outbound={result.outbound} inbound={result.inbound} searchQuery={query} selectedOutbound={selected[0]} selectedReturn={selected[1]} />}
  </>;
}
