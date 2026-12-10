import Link from "next/link";
import { actionPath } from "../lib/intent";
import { listAirports } from "../lib/backend";
import { SearchForm } from "./flights/search-form";

export default async function HomePage() {
  const airports = await listAirports().catch(() => null);
  return (
    <>
      <section className="intro">
        <p className="eyebrow">ATLAS TRAVEL</p>
        <h1>Where are you flying?</h1>
        <p>Compare flights by route, date and local arrival time.</p>
      </section>
      <SearchForm airports={airports ?? []} />
      <p><Link href={actionPath("write-post")}>Write a travel post</Link></p>
      <section className="airport-guide" aria-labelledby="airport-guide">
        <h2 id="airport-guide">Airport codes</h2>
        {airports === null ? (
          <p className="notice">The airport directory is unavailable. Try again once the backend is running.</p>
        ) : airports.length === 0 ? (
          <p className="notice">The airport directory has no entries.</p>
        ) : (
          <ul>{airports.slice(0, 5).map((airport) => <li key={airport._id}><strong>{airport.iataCode}</strong> {airport.name}</li>)}</ul>
        )}
      </section>
    </>
  );
}
