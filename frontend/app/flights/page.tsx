import { getBackend, listAirports, type Flight } from "../../lib/backend";
import { FlightDetails } from "./flight-details";
import { SearchForm } from "./search-form";

type Params = { from?: string | string[]; to?: string | string[]; date?: string | string[] };
const fare = new Intl.NumberFormat("en", { style: "currency", currency: "EGP" });

async function search(from: string, to: string, date: string) {
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to) || from === to || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { error: "Enter two different airport codes and a valid date." };
  }
  try {
    const [origins, destinations] = await Promise.all([listAirports(from), listAirports(to)]);
    const origin = origins.find((airport) => airport.iataCode === from);
    const destination = destinations.find((airport) => airport.iataCode === to);
    if (!origin || !destination) return { error: "Check your three-letter airport codes." };
    const query = new URLSearchParams({
      departureAirportId: origin._id,
      arrivalAirportId: destination._id,
      departureDate: date,
      sortBy: "price",
    });
    const result = await getBackend<{ outbound: { items: Flight[] } }>("/api/flights/search", query);
    return { flights: result.outbound.items };
  } catch {
    return { error: "Flight search is unavailable. Check the date or try again." };
  }
}

export default async function FlightsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const from = typeof params.from === "string" ? params.from.trim().toUpperCase() : "";
  const to = typeof params.to === "string" ? params.to.trim().toUpperCase() : "";
  const date = typeof params.date === "string" ? params.date : "";
  const result = from || to || date ? await search(from, to, date) : null;

  return (
    <>
      <h1>Flights</h1>
      <p className="muted">One way · One adult · Times are local to each airport</p>
      <SearchForm values={{ from, to, date }} />
      <section aria-label="Flight results">
        {!result && <p className="notice">Enter a route and departure date to see flights.</p>}
        {result?.error && <p className="notice" role="alert">{result.error}</p>}
        {result?.flights?.length === 0 && <p className="notice">No flights found. Try a different date or route.</p>}
        {result?.flights?.map((flight) => (
          <article className="flight-row" key={flight._id}>
            <h2>{flight.airline.name} · {flight.flightNumber}</h2>
            <div className="flight-times">
              <div><strong>{flight.departureAirport.iataCode}</strong><br />{flight.departureLocalDateTime.replace("T", " ")}</div>
              <span className="muted">{Math.floor(flight.durationMinutes / 60)}h {flight.durationMinutes % 60}m</span>
              <div><strong>{flight.arrivalAirport.iataCode}</strong><br />{flight.arrivalLocalDateTime.replace("T", " ")}</div>
            </div>
            <div className="fare"><strong>{fare.format(flight.priceMinorUnits / 100)}</strong><span className="muted">Per adult</span></div>
            <FlightDetails flight={flight} />
          </article>
        ))}
      </section>
    </>
  );
}
