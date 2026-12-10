"use client";

import { useRef, useState, type FormEvent } from "react";
import { apiRequest } from "../../../lib/auth";
import type { HotelBooking } from "../../../lib/hotels";
import { ApiError, readJson } from "../../../lib/payments";

/**
 * HTL-23: one rating (1–5) and an optional review (up to 1,000
 * characters) per completed reservation; the author can edit or delete it.
 */
export function ReviewPanel({ booking, onChanged }: { booking: HotelBooking; onChanged: () => void }) {
  const mine = booking.myReview;
  const [editing, setEditing] = useState(!mine);
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [body, setBody] = useState(mine?.body ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (rating < 1 || rating > 5) return setError("Choose a rating from 1 to 5.");
    if (body.length > 1000) return setError("Keep the review to 1,000 characters.");
    setBusy(true);
    setError("");
    try {
      await readJson(await apiRequest(
        mine ? `/api/reviews/${mine.id}` : `/api/hotel-bookings/${booking.id}/review`,
        mine ? "PATCH" : "POST",
        { rating, body: body.trim() },
      ), "Could not save your review.");
      setEditing(false);
      onChanged();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save your review.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!mine) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest(`/api/reviews/${mine.id}`, "DELETE", { confirm: true });
      if (!response.ok && response.status !== 204) throw new Error();
      dialog.current?.close();
      setRating(0);
      setBody("");
      setEditing(true);
      onChanged();
    } catch {
      setError("Could not delete your review. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="notice" id="review" aria-labelledby="review-title">
    <h2 id="review-title">{mine ? "Your review" : "Review your stay"}</h2>
    {mine?.hidden && <p className="muted">An administrator hid this review, so only you can see it.</p>}
    {mine && !editing && <>
      <p><strong aria-label={`${mine.rating} out of 5`}>{"★".repeat(mine.rating)}{"☆".repeat(5 - mine.rating)}</strong></p>
      {mine.body ? <p>{mine.body}</p> : <p className="muted">No written review.</p>}
      <div className="account-actions">
        <button type="button" onClick={() => setEditing(true)}>Edit review</button>
        <button type="button" className="danger-button" onClick={() => dialog.current?.showModal()}>Delete review</button>
      </div>
    </>}
    {editing && <form className="auth-form" onSubmit={save}>
      <fieldset className="rating-input">
        <legend>Rating</legend>
        {[1, 2, 3, 4, 5].map((value) => <label key={value} className="consent">
          <input type="radio" name="rating" required={value === 1} value={value} checked={rating === value} onChange={() => setRating(value)} />
          {value} {value === 1 ? "star" : "stars"}
        </label>)}
      </fieldset>
      <label className="auth-field">Review (optional)
        <textarea rows={5} maxLength={1000} value={body} onChange={(event) => setBody(event.target.value)} />
        <span className="muted">{body.length} / 1,000 characters</span>
      </label>
      <div className="account-actions">
        <button type="submit" disabled={busy}>{busy ? "Saving…" : mine ? "Save changes" : "Post review"}</button>
        {mine && <button type="button" onClick={() => { setEditing(false); setRating(mine.rating); setBody(mine.body ?? ""); setError(""); }} disabled={busy}>Cancel</button>}
      </div>
    </form>}
    {error && <p className="field-error" role="alert">{error}</p>}
    <dialog ref={dialog} aria-labelledby="delete-review-title">
      <h2 id="delete-review-title">Delete your review?</h2>
      <p>Your rating and text will be removed from the hotel page. You can write a new review afterwards.</p>
      <div className="account-actions">
        <button type="button" className="danger-button" onClick={remove} disabled={busy}>{busy ? "Deleting…" : "Yes, delete"}</button>
        <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>Keep review</button>
      </div>
    </dialog>
  </section>;
}
