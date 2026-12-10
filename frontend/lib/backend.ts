export interface Airport {
  _id: string;
  name: string;
  iataCode: string;
  cityId: string;
  countryCode: string;
  timeZone: string;
}

export interface FlightDetail {
  _id: string;
  flightNumber: string;
  airline: {
    name: string;
    code: string;
    cancellationTiers: { daysBeforeDeparture: number; refundPercentage: number }[];
    extraBaggagePolicy?: { pricePerBagMinorUnits: number; maxExtraBagsPerPassenger: number };
  };
  departureAirport: Airport;
  arrivalAirport: Airport;
  departureAt: string;
  arrivalAt: string;
  departureLocalDateTime: string;
  arrivalLocalDateTime: string;
  durationMinutes: number;
  canBook: boolean;
  status: string;
  cabins: {
    _id: string;
    cabinClass: string;
    priceMinorUnits: number;
    seatsRemaining: number;
    freeBagCount: number;
    maxBagWeightKg: number;
  }[];
}

export interface Flight extends FlightDetail {
  priceMinorUnits: number;
}

export class BackendHttpError extends Error {
  constructor(public status: number) {
    super(`Backend returned HTTP ${status}`);
  }
}

export async function getBackend<T>(path: string, query = new URLSearchParams()): Promise<T> {
  const url = new URL(path, process.env.BACKEND_URL ?? "http://127.0.0.1:3000");
  url.search = query.toString();
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new BackendHttpError(response.status);
  return response.json() as Promise<T>;
}

export interface Page<T> {
  items: T[];
  page: number;
  totalPages: number;
}

export async function listAirports() {
  const first = await getBackend<Page<Airport>>("/api/airports");
  const remaining = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) =>
      getBackend<Page<Airport>>("/api/airports", new URLSearchParams({ page: String(index + 2) })),
    ),
  );
  return [first, ...remaining].flatMap((page) => page.items);
}

/** GEN-07: official countries and cities for location pickers. */
export async function listPlaces() {
  const [countries, cities] = await Promise.all([
    getBackend<import("./hotels").Country[]>("/api/countries"),
    getBackend<import("./hotels").City[]>("/api/cities"),
  ]);
  return { countries, cities };
}
