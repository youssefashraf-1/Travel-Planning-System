"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Review, ReviewList } from "../../../lib/hotels";
import { manage } from "../../../lib/moderator";
import { Pager } from "../../_components/pager";

/** HTL-26 (optional): the hotel moderator answers guest reviews; a new reply replaces the old one. */
function ReplyForm({ review, saved }: { review: Review; saved: () => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = String(new FormData(event.currentTarget).get("body") ?? "").trim();
    if (!body) return setError("Write a reply first.");
    setBusy(true);
    setError("");
    try {
      await manage(`/api/reviews/${review.id}/reply`, "POST", { body });
      setOpen(false);
      saved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not save the reply.");
    } finally {
      setBusy(false);
    }
  }
  if (!open) return <button type="button" className="link-button" onClick={() => setOpen(true)}>{review.reply ? "Edit reply" : "Reply"}</button>;
  return <form className="auth-form" onSubmit={submit}>
    <label className="auth-field">Your reply (shown publicly under the review)<textarea name="body" rows={3} maxLength={1000} defaultValue={review.reply?.body} required /></label>
    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="row-actions">
      <button disabled={busy}>{busy ? "Saving…" : "Publish reply"}</button>
      <button type="button" className="link-button" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
    </div>
  </form>;
}

export function HotelReviewReplies({ hotelId }: { hotelId: string }) {
  const [page, setPage] = useState(1);
  const [list, setList] = useState<ReviewList & { page: number; totalPages: number }>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    try { setList(await manage(`/api/hotels/${hotelId}/reviews?page=${page}`)); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load the reviews."); }
  }, [hotelId, page]);
  useEffect(() => { void load(); }, [load]);

  return <section className="notice" aria-label="Guest reviews">
    {message && <p role="status">{message}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
    {list?.items.length === 0 && <p className="muted">No reviews yet. Guests can review after a completed stay.</p>}
    {list && list.items.length > 0 && <ul className="review-list">{list.items.map((r) => <li key={r.id} className="review">
      <p><strong aria-label={`${r.rating} out of 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</strong> · {r.authorName} · <time dateTime={r.createdAt}>{new Date(r.createdAt).toLocaleDateString()}</time></p>
      {r.body && <p>{r.body}</p>}
      {r.reply && <blockquote className="review-reply"><strong>Your reply:</strong> {r.reply.body}</blockquote>}
      <ReplyForm review={r} saved={() => { setMessage("Reply published."); void load(); }} />
    </li>)}</ul>}
    {list && <Pager page={list.page} totalPages={list.totalPages} go={setPage} />}
  </section>;
}
