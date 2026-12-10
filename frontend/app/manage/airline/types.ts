export interface Airline {
  id: string;
  name: string;
  code: string;
  logoUrl?: string;
  isActive: boolean;
  extraBaggagePolicy?: { pricePerBagMinorUnits: number; maxExtraBagsPerPassenger: number };
  cancellationTiers: { daysBeforeDeparture: number; refundPercentage: number }[];
}

export interface ManagedCabin {
  id: string;
  cabinClass: string;
  totalSeats: number;
  bookedSeats: number;
  heldSeats: number;
  remainingSeats: number;
  priceMinorUnits: number;
  freeBagCount: number;
  maxBagWeightKg: number;
}

export interface ManagedFlight {
  id: string;
  flightNumber: string;
  status: "scheduled" | "departed" | "cancelled";
  departureAirport: { id: string; iataCode: string; name: string; timeZone: string };
  arrivalAirport: { id: string; iataCode: string; name: string; timeZone: string };
  departureLocalDateTime: string;
  arrivalLocalDateTime: string;
  hasBookings: boolean;
  cabins: ManagedCabin[];
}

export const statusNames = { scheduled: "Scheduled", departed: "Departed", cancelled: "Cancelled" } as const;
