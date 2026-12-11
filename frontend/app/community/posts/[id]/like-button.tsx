"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiRequest } from "../../../../lib/auth";
import { loginPath } from "../../../../lib/intent";

/** BLG-06: like once, remove the like; the count comes from NestJS. */
export function LikeButton({ postId, initialCount }: { postId: string; initialCount: number }) {
  const router = useRouter();
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    // Guests get 401 here; the page is cached (ISR), so they read the current
    // count from the post itself.
    apiRequest(`/api/posts/${postId}/like`).then(async (response) => {
      if (response.status === 401) {
        const post = await fetch(`/api/posts/${postId}`, { cache: "no-store" });
        if (post.ok && active) setCount((await post.json()).likeCount);
        return;
      }
      if (!response.ok || !active) return;
      const state: { liked: boolean; likeCount: number } = await response.json();
      if (active) { setLiked(state.liked); setCount(state.likeCount); }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [postId]);

  async function toggle() {
    setBusy(true);
    try {
      const response = await apiRequest(`/api/posts/${postId}/like`, liked ? "DELETE" : "POST");
      if (response.status === 401) return router.push(loginPath(`/community/posts/${postId}`));
      if (response.ok) {
        const state: { liked: boolean; likeCount: number } = await response.json();
        setLiked(state.liked);
        setCount(state.likeCount);
      }
    } finally {
      setBusy(false);
    }
  }

  return <button type="button" className={liked ? "like-button liked" : "like-button"} aria-pressed={liked} onClick={toggle} disabled={busy}>
    {liked ? "♥ Liked" : "♡ Like"} · {count}
  </button>;
}
