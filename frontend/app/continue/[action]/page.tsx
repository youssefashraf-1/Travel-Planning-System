import { notFound } from "next/navigation";
import { actionLabels, actionPath, isAccountAction, safeReturnPath } from "../../../lib/intent";
import { getBackend, type FlightDetail } from "../../../lib/backend";
import type { HotelDetails } from "../../../lib/hotels";
import { maxPassengers } from "../../../lib/flight-booking";
import { ResumeAction } from "./resume-action";

export default async function ContinuePage({ params, searchParams }: {
  params: Promise<{ action: string }>;
  searchParams: Promise<{ id?: string; returnId?: string; party?: string; cabin?: string; checkIn?: string; checkOut?: string; guests?: string; rooms?: string }>;
}) {
  const [{ action }, { id, returnId, party, cabin, checkIn, checkOut, guests, rooms }] = await Promise.all([params, searchParams]);
  if (!isAccountAction(action) || (action !== "write-post" && typeof id !== "string")) notFound();
  if (returnId !== undefined && (action !== "book-flight" || typeof returnId !== "string")) notFound();
  if ([party, cabin].some((value) => value !== undefined && (typeof value !== "string" || action !== "book-flight"))) notFound();
  const stay = action === "book-hotel" && checkIn && checkOut && guests && rooms ? { checkIn, checkOut, guests, rooms } : undefined;
  const path = safeReturnPath(actionPath(action, id, returnId, { party, cabin }, stay));
  if (!path) notFound();
  // HTL-15: the rooms free right now for the chosen stay.
  const hotel = action === "book-hotel" && stay
    ? await getBackend<HotelDetails>(`/api/hotels/${id}`, new URLSearchParams({ checkInDate: stay.checkIn, checkOutDate: stay.checkOut })).catch(() => undefined)
    : undefined;
  const flights = action === "book-flight"
    ? await Promise.all([id!, ...(returnId ? [returnId] : [])].map((flightId) =>
      getBackend<FlightDetail>(`/api/flights/${flightId}`),
    )).catch(() => undefined)
    : undefined;
  const count = (party ?? "1,0,0").split(",").map(Number);
  const tooMany = count.reduce((total, value) => total + value, 0) > maxPassengers;
  return <ResumeAction action={action} title={actionLabels[action]} path={path} id={id} flights={flights}
    party={tooMany ? undefined : count} cabin={cabin} tooMany={tooMany}
    hotel={hotel} stay={stay ? { guests: Number(stay.guests), rooms: Number(stay.rooms) } : undefined} />;
}
