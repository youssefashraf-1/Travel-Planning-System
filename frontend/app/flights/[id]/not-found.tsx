import Link from "next/link";

export default function FlightNotFound() {
  return <>
    <h1>Flight not found</h1>
    <p>This flight may no longer be listed.</p>
    <Link href="/flights">Search flights</Link>
  </>;
}
