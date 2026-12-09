"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { accountPath, currentAccount, type Account } from "../../../lib/auth";
import type { FlightDetail } from "../../../lib/backend";
import type { HotelDetails } from "../../../lib/hotels";
import { BookingForm } from "./booking-form";
import { HotelBookingForm } from "./hotel-booking-form";
import { loginPath, type AccountAction } from "../../../lib/intent";

const details: Record<Exclude<AccountAction, "book-flight" | "book-hotel" | "review-stay">, string> = {
  "write-post": "Your post action was restored. The editor will be added in the community phase.",
};

export function ResumeAction({ action, title, path, id, flights, party, cabin, tooMany, hotel, stay }: {
  action: AccountAction;
  title: string;
  path: string;
  id?: string;
  flights?: FlightDetail[];
  party?: number[];
  cabin?: string;
  tooMany?: boolean;
  hotel?: HotelDetails;
  stay?: { guests: number; rooms: number };
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    currentAccount().then(async (response) => {
      if (!active) return;
      if (response.status === 401) return router.replace(loginPath(path));
      if (!response.ok) {
        setError("This action is unavailable for your account.");
        return;
      }
      const account: Account = await response.json();
      if (!active) return;
      const home = accountPath(account.role);
      if (account.role !== "traveler") return router.replace(home);
      if (account.mustChangePassword) return router.replace(`${home}?returnTo=${encodeURIComponent(path)}`);
      // HTL-23: the review form lives on the reservation page.
      if (action === "review-stay" && id) return router.replace(`/hotel-bookings/${id}#review`);
      if (action === "write-post") return router.replace("/community/new");
      setReady(true);
    }).catch(() => { if (active) setError("The account service is unavailable. Try again."); });
    return () => { active = false; };
  }, [action, id, path, router]);

  if (!ready) return <p className="notice" role={error ? "alert" : "status"}>{error || "Checking your account…"}</p>;

  if (action === "book-flight") {
    if (tooMany || !flights?.[0] || flights.some((flight) => !flight.canBook)) return <>
      <p className="notice" role="alert">{tooMany ? "Book up to nine passengers at a time." : "The selected flight is unavailable. Search again to choose another flight."}</p>
      <Link href="/flights">Back to flight search</Link>
    </>;
    return <BookingForm key={path} outbound={flights[0]} inbound={flights[1]} party={party} preferredCabin={cabin} path={path} />;
  }

  if (action === "book-hotel") {
    if (!hotel?.availability || !stay || !hotel.canBook) return <>
      <p className="notice" role="alert">{hotel && !hotel.canBook ? "This hotel is not taking bookings right now." : "Choose dates on the hotel page to see its free rooms."}</p>
      <Link href={id ? `/hotels/${id}` : "/hotels"}>Back to the hotel</Link>
    </>;
    return <HotelBookingForm hotel={hotel} guests={stay.guests} rooms={stay.rooms} />;
  }

  if (action === "review-stay" || action === "write-post") return <p className="notice" role="status">Opening…</p>;

  return <section className="auth-panel">
    <h1>{title}</h1>
    <p>{details[action]}</p>
    {id && <p className="muted">Selection ID {id}</p>}
    <Link href="/account/traveler">Return to traveler home</Link>
  </section>;
}
