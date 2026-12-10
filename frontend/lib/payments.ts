import { apiRequest, errorMessages } from "./auth";

export type BookingType = "flight" | "hotel";
/** What a payment can be for: a booking, or the fare difference of a flight change (FLT-27). */
export type PaymentType = BookingType | "flight_change";
export type PaymentStatus = "pending" | "succeeded" | "failed" | "cancelled";
export type RefundStatus = "pending" | "refunded" | "failed";

export interface Payment {
  id: string;
  bookingType: BookingType;
  bookingId: string;
  amountMinorUnits: number;
  currency: string;
  status: PaymentStatus;
  clientSecret?: string;
  failureMessage?: string;
  bookingStatus: string;
  bookingReference?: string;
  holdExpiresAt: string;
  refund?: { id: string; amountMinorUnits: number; currency: string; status: RefundStatus };
}

export interface FlightPolicy {
  leg: "outbound" | "return";
  cabinClass: string;
  freeBaggage: { bags: number; maxWeightKgPerBag: number };
  extraBaggage: { pricePerBagMinorUnits: number; maxExtraBagsPerPassenger: number } | null;
  cancellationTiers: { daysBeforeDeparture: number; refundPercentage: number }[];
  cancellationRule: string;
}

export interface HotelPolicy {
  checkInTime: string;
  checkOutTime: string;
  timeZone: string;
  cancellationTiers: { daysBeforeCheckIn: number; refundPercentage: number }[];
  cancellationRule: string;
}

export interface BookingPolicies {
  bookingType: BookingType;
  bookingId: string;
  bookingStatus: string;
  policies: (FlightPolicy | HotelPolicy)[];
  policyAcceptedAt?: string;
  totalMinorUnits: number;
  currency: string;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function readJson<T>(response: Response, fallback: string): Promise<T> {
  if (response.ok) return response.json() as Promise<T>;
  const message = (await errorMessages(response)).join(" ");
  throw new ApiError(response.status, message || fallback);
}

export const getPolicies = async (type: BookingType, id: string) =>
  readJson<BookingPolicies>(await apiRequest(`/api/bookings/${type}/${id}/policies`), "Could not load the booking policies.");

export const acceptPolicies = async (type: BookingType, id: string) =>
  readJson<BookingPolicies>(
    await apiRequest(`/api/bookings/${type}/${id}/accept-policies`, "POST", { accept: true }),
    "Could not record your acceptance.",
  );

export const getPayment = async (id: string) =>
  readJson<Payment>(await apiRequest(`/api/payments/${id}`), "Could not check the payment.");

export const retryPayment = async (id: string) =>
  readJson<Payment>(await apiRequest(`/api/payments/${id}/retry`, "POST", {}), "Could not restart the payment.");

/** The payment id saved for a booking in this browser tab, if any. */
const savedKey = (type: PaymentType, id: string) => `atlas-payment:${type}:${id}`;
export function savedPaymentId(type: PaymentType, id: string) {
  try { return sessionStorage.getItem(savedKey(type, id)) ?? undefined; } catch { return undefined; }
}
export function savePaymentId(type: PaymentType, id: string, paymentId: string) {
  try { sessionStorage.setItem(savedKey(type, id), paymentId); } catch { /* private mode */ }
}

/**
 * Starts the card payment for a booking, or resumes the one already in
 * progress, so a second click or a page refresh never makes a second
 * PaymentIntent. Returns the payment with a client secret for Elements.
 */
export async function startPayment(type: PaymentType, bookingId: string): Promise<Payment> {
  const existing = savedPaymentId(type, bookingId);
  if (existing) {
    const payment = await getPayment(existing).catch(() => undefined);
    if (payment && payment.status !== "cancelled") {
      return payment.status === "succeeded" ? payment : retryPayment(existing);
    }
  }
  const response = await apiRequest("/api/payments", "POST", { bookingType: type, bookingId });
  if (response.status === 409) {
    const message = (await errorMessages(response)).join(" ");
    // "This booking already has a payment in progress. Retry it with POST /api/payments/<id>/retry."
    const inProgress = message.match(/\/api\/payments\/([a-f\d]{24})\/retry/i)?.[1];
    if (inProgress) {
      savePaymentId(type, bookingId, inProgress);
      return retryPayment(inProgress);
    }
    throw new ApiError(409, message || "This booking cannot be paid now.");
  }
  const payment = await readJson<Payment>(response, "Could not start the payment.");
  savePaymentId(type, bookingId, payment.id);
  return payment;
}

export const refundLabel: Record<RefundStatus, string> = {
  pending: "Refund pending",
  refunded: "Refunded",
  failed: "Refund failed",
};
