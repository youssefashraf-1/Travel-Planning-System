import { notFound } from "next/navigation";
import { HotelBookingView } from "./booking-view";

export default async function HotelBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  return <HotelBookingView id={id} />;
}
