export interface Airport {
  _id: string;
  name: string;
  iataCode: string;
}

export interface Flight {
  _id: string;
  flightNumber: string;
  airline: { name: string };
  departureAirport: Airport;
  arrivalAirport: Airport;
  departureLocalDateTime: string;
  arrivalLocalDateTime: string;
  durationMinutes: number;
  priceMinorUnits: number;
  cabins: {
    _id: string;
    cabinClass: string;
    seatsRemaining: number;
    freeBagCount: number;
    maxBagWeightKg: number;
  }[];
}

export async function getBackend<T>(path: string, query = new URLSearchParams()): Promise<T> {
  const url = new URL(path, process.env.BACKEND_URL ?? "http://127.0.0.1:3000");
  url.search = query.toString();
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Backend returned HTTP ${response.status}`);
  return response.json() as Promise<T>;
}

export async function listAirports(search?: string) {
  const query = new URLSearchParams();
  if (search) query.set("search", search);
  const result = await getBackend<{ items: Airport[] }>("/api/airports", query);
  return result.items;
}
