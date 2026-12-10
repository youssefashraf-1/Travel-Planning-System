import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackendHttpError, getBackend } from "../../../lib/backend";
import { ratingText, stars, stayError, type HotelDetails } from "../../../lib/hotels";
import { actionPath } from "../../../lib/intent";
import { money } from "../../../lib/money";
import { FavouriteButton } from "../../_components/favourite-button";
import { HotelReviews } from "./hotel-reviews";

type Params = Record<string, string | string[] | undefined>;
const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

async function load(id: string, checkIn: string, checkOut: string) {
  const query = new URLSearchParams();
  if (checkIn && checkOut) {
    query.set("checkInDate", checkIn);
    query.set("checkOutDate", checkOut);
  }
  return getBackend<HotelDetails>(`/api/hotels/${id}`, query);
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) return { title: "Hotel · Atlas" };
  const hotel = await load(id, "", "").catch(() => undefined);
  return hotel ? { title: `${hotel.name} · Atlas`, description: `${hotel.starClass}-star hotel in ${hotel.cityName}. ${hotel.description.slice(0, 120)}` } : { title: "Hotel · Atlas" };
}

/** HTL-13, HTL-14, HTL-15, HTL-24: public hotel page with the rooms free for a stay. */
export default async function HotelPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Params> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const checkIn = text(query.checkIn);
  const checkOut = text(query.checkOut);
  const guests = text(query.guests) || "2";
  const rooms = text(query.rooms) || "1";
  const dateError = checkIn || checkOut ? stayError(checkIn, checkOut, guests, rooms) : "";
  let hotel: HotelDetails;
  try {
    hotel = await load(id, dateError ? "" : checkIn, dateError ? "" : checkOut);
  } catch (error) {
    if (error instanceof BackendHttpError && error.status === 404) notFound();
    return <p className="notice" role="alert">This hotel could not be loaded. Try again in a moment.</p>;
  }
  const availability = hotel.availability;
  const reserve = actionPath("book-hotel", hotel.id, undefined, undefined, { checkIn, checkOut, guests, rooms });
  const capacity = availability?.rooms.reduce((sum, room) => sum + room.maxOccupancy, 0) ?? 0;

  return <article className="booking-panel">
    <p className="eyebrow"><Link href="/hotels">Hotels</Link> · {hotel.cityName}, {hotel.countryName}</p>
    <h1>{hotel.name}</h1>
    <FavouriteButton type="hotel" id={hotel.id} returnTo={`/hotels/${hotel.id}`} />
    <p><span aria-label={`${hotel.starClass} star hotel`}>{stars(hotel.starClass)}</span> · {hotel.address} · {ratingText(hotel.averageRating, hotel.ratingCount)}</p>
    {!hotel.isActive && <p className="notice" role="status">This hotel is not taking bookings right now.</p>}
    {hotel.photoUrls.length > 0 && <div className="hotel-photos">
      {hotel.photoUrls.map((url, index) => <img key={url} src={url} alt={`${hotel.name} photo ${index + 1}`} />)}
    </div>}
    <section className="notice">
      <h2>About</h2>
      <p>{hotel.description}</p>
      {hotel.amenities.length > 0 && <>
        <h3>Amenities</h3>
        <ul className="chips">{hotel.amenities.map((amenity) => <li key={amenity}>{amenity}</li>)}</ul>
      </>}
    </section>
    <section className="notice">
      <h2>Policies</h2>
      {hotel.policy ? <>
        <p>Check-in from <strong>{hotel.policy.checkInTime}</strong> · check-out by <strong>{hotel.policy.checkOutTime}</strong> ({hotel.timeZone} time)</p>
        <h3>Cancellation</h3>
        {hotel.policy.cancellationTiers.length
          ? <ul>{[...hotel.policy.cancellationTiers].sort((a, b) => b.daysBeforeCheckIn - a.daysBeforeCheckIn).map((tier) =>
            <li key={tier.daysBeforeCheckIn}>{tier.daysBeforeCheckIn} or more days before check-in: {tier.refundPercentage}% refund</li>)}</ul>
          : <p>No refund after booking.</p>}
      </> : <p>The hotel has not published its policies yet, so it cannot take bookings.</p>}
    </section>

    <section className="notice" aria-labelledby="rooms-title">
      <h2 id="rooms-title">Rooms</h2>
      <form className="search-form stay-form" action={`/hotels/${hotel.id}`}>
        <label>Check-in<input type="date" name="checkIn" defaultValue={checkIn} required /></label>
        <label>Check-out<input type="date" name="checkOut" defaultValue={checkOut} required /></label>
        <label>Guests<input type="number" name="guests" min="1" max="60" defaultValue={guests} required /></label>
        <label>Rooms<input type="number" name="rooms" min="1" max="10" defaultValue={rooms} required /></label>
        <button type="submit">Check availability</button>
      </form>
      {dateError && <p className="field-error" role="alert">{dateError}</p>}
      {!availability && !dateError && <p>Choose dates to see the rooms free for your whole stay.</p>}
      {availability && <>
        <p>{availability.rooms.length} {availability.rooms.length === 1 ? "room is" : "rooms are"} free for all {availability.nights} {availability.nights === 1 ? "night" : "nights"}, {availability.checkInDate} to {availability.checkOutDate}.</p>
        {availability.rooms.length > 0 && <table className="room-table">
          <thead><tr><th scope="col">Room</th><th scope="col">Type</th><th scope="col">Beds</th><th scope="col">Sleeps</th><th scope="col">Per night</th><th scope="col">Whole stay</th></tr></thead>
          <tbody>{availability.rooms.map((room) => <tr key={room.id}>
            <td data-label="Room">{room.label}</td><td data-label="Type">{room.roomType}</td><td data-label="Beds">{room.bedCount}</td><td data-label="Sleeps">{room.maxOccupancy}</td>
            <td data-label="Per night">{money(room.nightlyPriceMinorUnits, availability.currency)}</td><td data-label="Whole stay">{money(room.stayPriceMinorUnits, availability.currency)}</td>
          </tr>)}</tbody>
        </table>}
        {hotel.canBook && availability.rooms.length >= Number(rooms) && capacity >= Number(guests)
          ? <Link className="booking-link" href={reserve}>Choose rooms and guests</Link>
          : <p className="muted">{hotel.canBook ? "Not enough free rooms or beds for this group on these dates. Try other dates." : "Bookings are closed for this hotel."}</p>}
      </>}
    </section>

    <HotelReviews hotelId={hotel.id} initial={{ averageRating: hotel.averageRating, ratingCount: hotel.ratingCount, items: hotel.latestReviews }} />
  </article>;
}
