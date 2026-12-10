import { isCalendarDate } from "./flight-search";
import type { BookingStatus } from "./flight-booking";

export interface Country { code: string; name: string; currencyCode: string }
export interface City { id: string; name: string; countryCode: string }

export interface HotelSearchItem {
  id: string;
  name: string;
  address: string;
  cityId: string;
  cityName: string;
  countryCode: string;
  starClass: number;
  amenities: string[];
  photoUrl?: string;
  cheapestNightlyPriceMinorUnits: number;
  cheapestStayPriceMinorUnits: number;
  freeRoomCount: number;
  averageRating?: number;
  ratingCount: number;
}

export interface HotelSearchResult {
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  currency: string;
  items: HotelSearchItem[];
  page: number;
  totalPages: number;
  totalItems: number;
}

export interface Review {
  id: string;
  rating: number;
  body?: string;
  authorName: string;
  createdAt: string;
  updatedAt: string;
  reply?: { body: string; repliedAt: string };
}

export interface ReviewList {
  averageRating?: number;
  ratingCount: number;
  items: Review[];
  page: number;
  totalPages: number;
  totalItems: number;
}

export interface AvailableRoom {
  id: string;
  label: string;
  roomType: string;
  bedCount: number;
  maxOccupancy: number;
  nightlyPriceMinorUnits: number;
  nights: number;
  stayPriceMinorUnits: number;
}

export interface Availability {
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  currency: string;
  rooms: AvailableRoom[];
}

export interface HotelDetails {
  id: string;
  name: string;
  address: string;
  cityId: string;
  cityName: string;
  countryCode: string;
  countryName: string;
  timeZone: string;
  description: string;
  starClass: number;
  amenities: string[];
  photoUrls: string[];
  policy?: { checkInTime: string; checkOutTime: string; cancellationTiers: { daysBeforeCheckIn: number; refundPercentage: number }[] };
  isActive: boolean;
  canBook: boolean;
  averageRating?: number;
  ratingCount: number;
  latestReviews: Review[];
  availability?: Availability;
}

export interface ReservedRoom {
  roomId: string;
  label: string;
  adults: number;
  childAges: number[];
  maxOccupancy: number;
  nightlyPriceMinorUnits: number;
  stayPriceMinorUnits: number;
}

/** GET /api/hotel-bookings/:id (HTL-20). */
export interface HotelBooking {
  id: string;
  reference?: string;
  status: BookingStatus;
  hotel: { id: string; name: string; address: string; cityName: string; timeZone: string };
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  checkInTime: string;
  checkOutTime: string;
  rooms: ReservedRoom[];
  guests: number;
  totalMinorUnits: number;
  currency: string;
  cancellationTiers: { daysBeforeCheckIn: number; refundPercentage: number }[];
  holdExpiresAt: string;
  policyAcceptedAt?: string;
  cancellation?: { allowed: boolean; refundPercentage: number; refundMinorUnits: number };
  refund?: { id: string; amountMinorUnits: number; currency: string; status: "pending" | "refunded" | "failed" };
  myReview?: { id: string; rating: number; body?: string; hidden: boolean };
  createdAt: string;
}

export type HotelBookingList = { group: "upcoming" | "past" | "cancelled"; items: HotelBooking[]; page: number; totalPages: number; totalItems: number };

export type HotelSearchValues = {
  where: string;
  checkIn: string;
  checkOut: string;
  guests: string;
  rooms: string;
  minPrice: string;
  maxPrice: string;
  minRating: string;
  sort: string;
  page: string;
};

export const hotelSearchDefaults: HotelSearchValues = {
  where: "", checkIn: "", checkOut: "", guests: "2", rooms: "1", minPrice: "", maxPrice: "", minRating: "", sort: "price-asc", page: "1",
};

export const hotelSortOptions = [
  ["price-asc", "Price: lowest first"],
  ["price-desc", "Price: highest first"],
  ["rating-desc", "Rating: highest first"],
  ["rating-asc", "Rating: lowest first"],
] as const;

/** Today's date as YYYY-MM-DD in the browser or server time zone. */
export function today() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** HTL-11: the stay checks shared by the form and the server page. */
export function stayError(checkIn: string, checkOut: string, guests: string, rooms: string) {
  if (!isCalendarDate(checkIn) || !isCalendarDate(checkOut)) return "Enter valid check-in and check-out dates.";
  if (checkIn < addDays(today(), -1)) return "Check-in cannot be in the past.";
  if (checkOut <= checkIn) return "Check-out must be after check-in.";
  const guestCount = Number(guests);
  const roomCount = Number(rooms);
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 60) return "Enter between 1 and 60 guests.";
  if (!Number.isInteger(roomCount) || roomCount < 1 || roomCount > 10) return "Choose between 1 and 10 rooms.";
  if (guestCount < roomCount) return "Each room needs at least one guest.";
  return "";
}

export const ratingText = (average: number | undefined, count: number) =>
  count ? `${average?.toFixed(1)} / 5 · ${count} ${count === 1 ? "rating" : "ratings"}` : "Not rated yet";

export const stars = (count: number) => "★".repeat(count) + "☆".repeat(Math.max(0, 5 - count));
