import { notFound } from "next/navigation";
import { BookingView } from "./booking-view";

export default async function FlightBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  return <BookingView id={id} />;
}
