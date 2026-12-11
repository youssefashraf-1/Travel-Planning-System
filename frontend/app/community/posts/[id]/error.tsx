"use client";

/** Shown when NestJS cannot be reached. Not cached, so a retry fetches again. */
export default function PostError({ reset }: { error: Error; reset: () => void }) {
  return <div className="notice" role="alert">
    <p>This post could not be loaded. Try again in a moment.</p>
    <button type="button" onClick={reset}>Try again</button>
  </div>;
}
