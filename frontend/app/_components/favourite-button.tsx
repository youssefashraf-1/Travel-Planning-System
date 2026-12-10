"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest, errorMessages } from "../../lib/auth";
import type { Favourite, FavouriteType } from "../../lib/favourites";
import { loginPath } from "../../lib/intent";

/** BON-02 (optional): travelers save a hotel or someone else's public trip. */
export function FavouriteButton({ type, id, returnTo }: { type: FavouriteType; id: string; returnTo: string }) {
  const router = useRouter();
  // undefined = checking, null = hidden (not a traveler or own trip)
  const [saved, setSaved] = useState<boolean | null>();
  const [guest, setGuest] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      for (let page = 1; page <= 20; page++) {
        const response = await fetch(`/api/favourites?type=${type}&page=${page}`, { cache: "no-store" });
        if (response.status === 401) { if (active) { setGuest(true); setSaved(false); } return; }
        if (!response.ok) { if (active) setSaved(null); return; }
        const list: { items: Favourite[]; totalPages: number } = await response.json();
        if (list.items.some((item) => item.id === id)) { if (active) setSaved(true); return; }
        if (page >= list.totalPages) break;
      }
      if (active) setSaved(false);
    })().catch(() => { if (active) setSaved(null); });
    return () => { active = false; };
  }, [type, id]);

  async function toggle() {
    if (guest) return router.push(loginPath(returnTo));
    setBusy(true);
    setError("");
    try {
      const response = saved
        ? await apiRequest(`/api/favourites/${type}/${id}`, "DELETE")
        : await apiRequest("/api/favourites", "POST", { type, id });
      if (response.status === 401) return router.push(loginPath(returnTo, true));
      if (!response.ok && response.status !== 409) throw new Error((await errorMessages(response)).join(" ") || "Could not update your favourites.");
      setSaved(!saved);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update your favourites.");
    } finally {
      setBusy(false);
    }
  }

  if (saved === undefined || saved === null) return null;
  return <div className="account-actions">
    <button type="button" className={saved ? "tab-button" : undefined} aria-pressed={saved} onClick={toggle} disabled={busy}>
      {saved ? "★ Saved to favourites" : "☆ Save to favourites"}
    </button>
    {error && <p className="field-error" role="alert">{error}</p>}
  </div>;
}
