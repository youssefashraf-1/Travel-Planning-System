import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackendHttpError, getBackend } from "../../../lib/backend";
import { money } from "../../../lib/money";
import { categoryLabels, type CategoryTotals, type PublicTrip } from "../../../lib/trips";
import { ReportButton } from "../../_components/report-button";
import { FavouriteButton } from "../../_components/favourite-button";
import { CloneButton } from "./clone-button";

const load = (id: string, currency?: string) =>
  getBackend<PublicTrip>(`/api/itineraries/public/${id}`, new URLSearchParams(currency ? { currency } : {}));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const trip = /^[a-f\d]{24}$/i.test(id) ? await load(id).catch(() => undefined) : undefined;
  return trip
    ? { title: `${trip.title} · Atlas`, description: `${trip.dayCount}-day trip in ${trip.countryNames.join(", ")} by ${trip.authorName}.` }
    : { title: "Trip · Atlas", robots: { index: false } };
}

/** ITN-21: read-only public itinerary. Private or hidden trips are 404. */
export default async function PublicTripPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ currency?: string }> }) {
  const [{ id }, { currency }] = await Promise.all([params, searchParams]);
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  let trip: PublicTrip;
  try {
    trip = await load(id, /^[A-Z]{3}$/.test(currency ?? "") ? currency : undefined);
  } catch (error) {
    if (error instanceof BackendHttpError && (error.status === 404 || error.status === 400)) notFound();
    return <p className="notice" role="alert">This trip could not be loaded. Try again in a moment.</p>;
  }
  const categories = Object.keys(categoryLabels) as (keyof CategoryTotals)[];

  return <article className="booking-panel">
    <p className="eyebrow"><Link href="/explore">Explore trips</Link></p>
    <h1>{trip.title}</h1>
    <p>By <Link href={`/authors/${trip.authorId}`}>{trip.authorName}</Link> · {trip.countryNames.join(", ")} · {trip.dayCount} {trip.dayCount === 1 ? "day" : "days"} from {trip.startDate}</p>
    {trip.clonedFrom && <p className="muted">Based on a trip by <Link href={`/authors/${trip.clonedFrom.originalAuthorId}`}>{trip.clonedFrom.originalAuthorName}</Link>.</p>}
    <CloneButton id={trip.id} />
    <FavouriteButton type="itinerary" id={trip.id} returnTo={`/explore/${trip.id}`} />
    <ReportButton type="itinerary" id={trip.id} returnTo={`/explore/${trip.id}`} />
    {trip.groups.length > 0 && <section className="notice"><h2>Route</h2><ol className="plain-list route">{trip.groups.map((group) =>
      <li key={group.number}><strong>{group.cityName}</strong> · day {group.firstDay}{group.dayCount > 1 ? `–${group.lastDay}` : ""} ({group.dayCount} {group.dayCount === 1 ? "day" : "days"})</li>)}</ol></section>}
    {trip.days.map((day) => <section key={day.id} className="day-card">
      <h3>Day {day.number} · {day.cityName}</h3>
      {day.notes && <p className="day-notes">{day.notes}</p>}
      {day.activities.length > 0 && <ul className="plain-list">{day.activities.map((activity) => <li key={activity.id} className="activity">
        <p><strong>{activity.localTime ? `${activity.localTime} · ` : ""}{activity.name}</strong>{activity.cost && ` · ${money(activity.cost.amountMinorUnits, activity.cost.currency)}`}</p>
        <p className="muted">{activity.description}</p>
        {activity.images.length > 0 && <div className="activity-images">{activity.images.map((image) => <img key={image.id} src={image.url} alt={activity.name} />)}</div>}
      </li>)}</ul>}
    </section>)}
    {trip.budget && <section className="notice budget-panel">
      <h2>Estimated budget</h2>
      <p className="budget-total">{money(trip.budget.totalMinorUnits, trip.budget.currency)}</p>
      <p className="muted">Exchange rates of {trip.budget.rateDate}. <Link href={`/explore/${trip.id}?currency=EGP`}>EGP</Link> · <Link href={`/explore/${trip.id}?currency=USD`}>USD</Link> · <Link href={`/explore/${trip.id}?currency=EUR`}>EUR</Link></p>
      <dl className="booking-totals">{categories.map((key) => <div key={key} className="total-row"><dt>{categoryLabels[key]}</dt><dd>{money(trip.budget!.byCategory[key], trip.budget!.currency)}</dd></div>)}</dl>
    </section>}
  </article>;
}
