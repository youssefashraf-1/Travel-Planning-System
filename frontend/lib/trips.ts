import { apiRequest } from "./auth";
import { readJson } from "./payments";

export type Visibility = "private" | "public";
export type BudgetCategory = "food" | "accommodation" | "in_city_transport" | "activities";

export interface Money { amountMinorUnits: number; currency: string }
export interface Activity { id: string; name: string; description: string; localTime?: string; cost?: Money; images: { id: string; url: string }[] }
export interface BudgetEntry extends Money { id: string; category: BudgetCategory; description?: string }
export interface Transport extends Money { id: string; mode: string; fromCityId: string; fromCityName: string; toCityId: string; toCityName: string }

/** ITN-27 (optional): a confirmed booking linked to a day. */
export interface LinkedBooking {
  id: string;
  bookingType: "flight" | "hotel";
  bookingId: string;
  reference?: string;
  status: string;
  title: string;
  amountMinorUnits: number;
  currency: string;
  countsInBudget: boolean;
}

export interface Day {
  linkedBookings?: LinkedBooking[];
  id: string;
  number: number;
  date: string;
  cityId: string;
  cityName: string;
  countryCode: string;
  notes?: string;
  activities: Activity[];
  budgetEntries: BudgetEntry[];
  transportCosts: Transport[];
}

export interface CityGroup { number: number; cityId: string; cityName: string; firstDay: number; lastDay: number; dayCount: number; startDate: string; endDate: string }

export interface TripSummary {
  id: string;
  title: string;
  countryCodes: string[];
  countryNames: string[];
  startDate: string;
  endDate?: string;
  dayCount: number;
  visibility: Visibility;
  updatedAt: string;
}

export interface Trip extends TripSummary {
  days: Day[];
  groups: CityGroup[];
  clonedFrom?: { sourceItineraryId: string; originalAuthorId: string; originalAuthorName: string };
  createdAt: string;
}

export interface PublicTrip extends Trip { authorId: string; authorName: string; budget?: BudgetSummary }

export type CategoryTotals = Record<BudgetCategory | "intercity_transport", number>;

export interface BudgetSummary {
  currency: string;
  totalMinorUnits: number;
  byCategory: CategoryTotals;
  byDay: { dayId: string; number: number; date: string; cityName: string; totalMinorUnits: number; byCategory: CategoryTotals }[];
  byGroup: (CityGroup & { subtotalMinorUnits: number })[];
  rateDate: string;
  ratesAreCached: boolean;
}

export interface PublicSearchResult {
  items: (TripSummary & { authorName: string; cityNames: string[] })[];
  page: number;
  totalPages: number;
  totalItems: number;
}

export const categoryLabels: Record<BudgetCategory | "intercity_transport", string> = {
  food: "Food",
  accommodation: "Accommodation",
  in_city_transport: "Local transport",
  activities: "Activities",
  intercity_transport: "Intercity transport",
};

export const MAX_DAYS = 60;

/** A NestJS itinerary request; returns the updated trip when there is one. */
export async function tripRequest<T = Trip>(path: string, method = "GET", body?: object): Promise<T> {
  return readJson<T>(await apiRequest(path, method, body), "The trip could not be saved.");
}

/** Deletes need the explicit confirmation NestJS asks for (GEN-03). */
export async function tripDelete(path: string) {
  const response = await apiRequest(path, "DELETE", { confirm: true });
  if (!response.ok) await readJson(response, "Could not delete it.");
}

/** EGP-style decimal text → minor units of a 2-decimal currency (0 decimals for JPY). */
export function toMinor(text: string, currency: string): number | undefined {
  const digits = currency === "JPY" ? 0 : 2;
  const pattern = digits ? /^\d+(\.\d{1,2})?$/ : /^\d+$/;
  if (!pattern.test(text.trim())) return undefined;
  const [whole, fraction = ""] = text.trim().split(".");
  return Number(whole + fraction.padEnd(digits, "0"));
}

export function fromMinor(minor: number, currency: string) {
  return currency === "JPY" ? String(minor) : (minor / 100).toFixed(2);
}
