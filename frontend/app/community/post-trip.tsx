"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest, errorMessages } from "../../lib/auth";
import type { PostDetails } from "../../lib/blog";
import { refreshPublicPost } from "../_actions/revalidate-post";

type TripItem = { id: string; title: string; dayCount: number; visibility: string };

/** BLG-13 (optional): attach one of the author's public trips to the post. */
export function PostTrip({ post, onPost }: { post: PostDetails; onPost: (post: PostDetails) => void }) {
  const [trips, setTrips] = useState<TripItem[]>();
  const [choice, setChoice] = useState(post.itinerary?.id ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const all: TripItem[] = [];
      for (let page = 1; page <= 10; page++) {
        const response = await apiRequest(`/api/itineraries?page=${page}`);
        if (!response.ok) break;
        const list: { items: TripItem[]; totalPages: number } = await response.json();
        all.push(...list.items);
        if (page >= list.totalPages) break;
      }
      setTrips(all.filter((trip) => trip.visibility === "public"));
    })().catch(() => setTrips([]));
  }, []);

  async function save(itineraryId: string | null) {
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest(`/api/posts/${post.id}/itinerary`, "PATCH", { itineraryId });
      if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "Could not update the trip.");
      const saved: PostDetails = await response.json();
      onPost(saved);
      await refreshPublicPost(post.id);
      setChoice(saved.itinerary?.id ?? "");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update the trip.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="notice" aria-labelledby="post-trip-title">
    <h2 id="post-trip-title">Trip</h2>
    {post.itinerary && <p>Attached: <Link href={`/explore/${post.itinerary.id}`}>{post.itinerary.title}</Link> · {post.itinerary.dayCount} days</p>}
    {!trips ? <p role="status">Loading your trips…</p> : trips.length === 0 && !post.itinerary
      ? <p className="muted">Make one of your <Link href="/trips">trips</Link> public to attach it here.</p>
      : <div className="inline-form">
        <label className="auth-field inline-field">Public trip<select value={choice} onChange={(e) => setChoice(e.target.value)}>
          <option value="">None</option>
          {trips.map((trip) => <option key={trip.id} value={trip.id}>{trip.title} ({trip.dayCount} days)</option>)}
        </select></label>
        <button type="button" disabled={busy || choice === (post.itinerary?.id ?? "")} onClick={() => save(choice || null)}>{busy ? "Saving…" : choice ? "Attach trip" : "Remove trip"}</button>
      </div>}
    <p className="muted">Readers see the trip only while it stays public.</p>
    {error && <p className="field-error" role="alert">{error}</p>}
  </section>;
}
