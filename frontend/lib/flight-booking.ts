import type { Airport, FlightDetail } from "./backend";
import { cabinOptions } from "./flight-search";

export const maxPassengers = 9;
export type PassengerType = "adult" | "child" | "infant";
export type Leg = "outbound" | "return";

export type Passenger = {
  type: PassengerType;
  fullName: string;
  dateOfBirth: string;
  passportOrIdNumber: string;
  outboundExtraBagWeightsKg?: number[];
  returnExtraBagWeightsKg?: number[];
};

type QuotedPassenger = Pick<Passenger, "fullName" | "dateOfBirth" | "passportOrIdNumber"> & {
  segments: {
    leg: Leg;
    type: PassengerType;
    fareMinorUnits: number;
    extraBagWeightsKg: number[];
    baggageFeeMinorUnits: number;
    /** FLT-28 (optional): the chosen seat, if any. */
    seat?: string;
  }[];
};

export type BookingQuote = {
  segments: {
    leg: Leg;
    flightId: string;
    airlineName: string;
    flightNumber: string;
    departureAirport: Pick<Airport, "iataCode" | "name">;
    arrivalAirport: Pick<Airport, "iataCode" | "name">;
    departureLocalDateTime: string;
    arrivalLocalDateTime: string;
    durationMinutes: number;
    cabinClass: string;
    cabinFareMinorUnits: number;
    freeBagCount: number;
    maxBagWeightKg: number;
    seats: number;
  }[];
  passengers: QuotedPassenger[];
  faresMinorUnits: number;
  baggageFeesMinorUnits: number;
  totalMinorUnits: number;
  currency: string;
};

export type BookingStatus = "pending_payment" | "expired" | "confirmed" | "completed" | "cancelled";

export type FlightHold = BookingQuote & {
  id: string;
  status: BookingStatus;
  holdExpiresAt: string;
};

/** GET /api/flight-bookings/:id (FLT-25): the full booking. */
export type FlightBooking = FlightHold & {
  tripType: "one_way" | "round_trip";
  reference?: string;
  policyAcceptedAt?: string;
  cancellationTiers: { daysBeforeDeparture: number; refundPercentage: number }[];
  cancellation?: { allowed: boolean; refundPercentage: number; refundMinorUnits: number };
  refund?: { id: string; amountMinorUnits: number; currency: string; status: "pending" | "refunded" | "failed" };
  createdAt: string;
  segments: (BookingQuote["segments"][number] & { departureAt: string; arrivalAt: string })[];
};

export type BookingGroup = "upcoming" | "past" | "cancelled";

export type FlightBookingListItem = Pick<FlightBooking, "id" | "reference" | "status" | "tripType" | "segments" | "totalMinorUnits" | "currency"> & {
  passengerCount: number;
  holdExpiresAt?: string;
};

export type FlightBookingList = {
  group: BookingGroup;
  items: FlightBookingListItem[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
};

export const statusLabel: Record<BookingStatus, string> = {
  pending_payment: "Pending payment",
  expired: "Expired",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const legLabel: Record<Leg, string> = { outbound: "Outbound", return: "Return" };

export function cabinLabel(cabin: string) {
  return cabinOptions.find(([key]) => key === cabin)?.[1] ?? cabin;
}

export function passengerTypeOn(birth: string, travel: string): PassengerType {
  const age = Number(travel.slice(0, 4)) - Number(birth.slice(0, 4)) - Number(travel.slice(5) < birth.slice(5));
  return age >= 12 ? "adult" : age >= 2 ? "child" : "infant";
}

export function cabinFor(flight: FlightDetail, cabinClass: string) {
  return flight.cabins.find((cabin) => cabin.cabinClass === cabinClass);
}

export function baggageLimit(flight: FlightDetail, cabinClass: string) {
  const maxWeight = cabinFor(flight, cabinClass)?.maxBagWeightKg ?? 0;
  const policy = flight.airline.extraBaggagePolicy;
  return {
    maxWeight,
    maxBags: maxWeight > 0 ? policy?.maxExtraBagsPerPassenger ?? 0 : 0,
    fee: policy?.pricePerBagMinorUnits ?? 0,
  };
}
