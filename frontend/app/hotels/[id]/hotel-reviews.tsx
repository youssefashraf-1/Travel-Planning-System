"use client";

import { useState } from "react";
import { ratingText, type Review, type ReviewList } from "../../../lib/hotels";
import { ReportButton } from "../../_components/report-button";

function ReviewItem({ review, hotelId }: { review: Review; hotelId: string }) {
  return <li className="review">
    <p><strong aria-label={`${review.rating} out of 5`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</strong> · {review.authorName} · <time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString()}</time></p>
    {review.body && <p>{review.body}</p>}
    {review.reply && <blockquote className="review-reply"><strong>Hotel reply:</strong> {review.reply.body}</blockquote>}
    <ReportButton type="review" id={review.id} returnTo={`/hotels/${hotelId}`} />
  </li>;
}

/** HTL-24: rating summary and reviews, newest first, 10 per page. */
export function HotelReviews({ hotelId, initial }: { hotelId: string; initial: Pick<ReviewList, "averageRating" | "ratingCount" | "items"> }) {
  const [list, setList] = useState<Pick<ReviewList, "averageRating" | "ratingCount" | "items"> & { page?: number; totalPages?: number }>(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function open(page: number) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/hotels/${hotelId}/reviews?page=${page}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      setList(await response.json());
    } catch {
      setError("Could not load reviews. Try again.");
    } finally {
      setLoading(false);
    }
  }

  const paged = list.page !== undefined;
  return <section className="notice" aria-labelledby="reviews-title">
    <h2 id="reviews-title">Reviews</h2>
    <p>{ratingText(list.averageRating, list.ratingCount)}</p>
    {list.items.length === 0 && <p className="muted">No reviews yet. Guests can review after a completed stay.</p>}
    <ul className="review-list">{list.items.map((review) => <ReviewItem key={review.id} review={review} hotelId={hotelId} />)}</ul>
    {error && <p className="field-error" role="alert">{error}</p>}
    {!paged && list.ratingCount > list.items.length && <button type="button" onClick={() => open(1)} disabled={loading}>{loading ? "Loading…" : "Show all reviews"}</button>}
    {paged && (list.totalPages ?? 1) > 1 && <nav className="pager" aria-label="Review pages">
      <button type="button" onClick={() => open(list.page! - 1)} disabled={loading || list.page! <= 1}>Newer</button>
      <span>Page {list.page} of {list.totalPages}</span>
      <button type="button" onClick={() => open(list.page! + 1)} disabled={loading || list.page! >= list.totalPages!}>Older</button>
    </nav>}
  </section>;
}
