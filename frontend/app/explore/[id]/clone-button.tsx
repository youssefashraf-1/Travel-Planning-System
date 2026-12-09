"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { loginPath } from "../../../lib/intent";
import { ApiError } from "../../../lib/payments";
import { tripRequest, type Trip } from "../../../lib/trips";

/** ITN-21: copy a public trip into the traveler's own private, independent trip. */
export function CloneButton({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function clone() {
    setBusy(true);
    setError("");
    try {
      const copy = await tripRequest<Trip>(`/api/itineraries/${id}/clone`, "POST", {});
      router.push(`/trips/${copy.id}`);
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) return router.push(loginPath(`/explore/${id}`));
      setError(caught instanceof ApiError ? caught.message : "Could not clone this trip.");
      setBusy(false);
    }
  }

  return <div className="account-actions">
    <button type="button" onClick={clone} disabled={busy}>{busy ? "Cloning…" : "Clone to my trips"}</button>
    {error && <p className="field-error" role="alert">{error}</p>}
  </div>;
}
