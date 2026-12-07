import { notFound } from "next/navigation";
import { actionLabels, actionPath, isAccountAction, safeReturnPath } from "../../../lib/intent";
import { getBackend, type FlightDetail } from "../../../lib/backend";
import { maxPassengers } from "../../../lib/flight-booking";
import { ResumeAction } from "./resume-action";

export default async function ContinuePage({ params, searchParams }: {
  params: Promise<{ action: string }>;
  searchParams: Promise<{ id?: string; returnId?: string; party?: string; cabin?: string }>;
}) {
  const [{ action }, { id, returnId, party, cabin }] = await Promise.all([params, searchParams]);
  if (!isAccountAction(action) || (action !== "write-post" && typeof id !== "string")) notFound();
  if (returnId !== undefined && (action !== "book-flight" || typeof returnId !== "string")) notFound();
  if ([party, cabin].some((value) => value !== undefined && (typeof value !== "string" || action !== "book-flight"))) notFound();
  const path = safeReturnPath(actionPath(action, id, returnId, { party, cabin }));
  if (!path) notFound();
  const flights = action === "book-flight"
    ? await Promise.all([id!, ...(returnId ? [returnId] : [])].map((flightId) =>
      getBackend<FlightDetail>(`/api/flights/${flightId}`),
    )).catch(() => undefined)
    : undefined;
  const count = (party ?? "1,0,0").split(",").map(Number);
  const tooMany = count.reduce((total, value) => total + value, 0) > maxPassengers;
  return <ResumeAction action={action} title={actionLabels[action]} path={path} id={id} flights={flights}
    party={tooMany ? undefined : count} cabin={cabin} tooMany={tooMany} />;
}
