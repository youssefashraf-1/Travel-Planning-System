"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiRequest, errorMessages } from "../../../lib/auth";
import { postDate, type PostList } from "../../../lib/blog";
import { loginPath } from "../../../lib/intent";
import { ConfirmButton } from "../../_components/confirm-button";
import { refreshPublicPost } from "../../_actions/revalidate-post";

/** BLG-03, BLG-04: the author's posts, drafts included, with edit and delete. */
export function MyPosts({ page }: { page: number }) {
  const router = useRouter();
  const [list, setList] = useState<PostList>();
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const response = await apiRequest(`/api/posts/mine?page=${page}`);
    if (response.status === 401) return router.replace(loginPath("/community/mine", true));
    if (!response.ok) return setError((await errorMessages(response)).join(" ") || "Could not load your posts.");
    setList(await response.json());
  }, [page, router]);
  useEffect(() => { load().catch(() => setError("Could not load your posts. Try again.")); }, [load]);

  return <section className="booking-panel">
    <h1>My posts</h1>
    <div className="account-actions"><Link className="booking-link" href="/community/new">Write a post</Link><Link href="/community">Community feed</Link></div>
    {error && <p className="notice" role="alert">{error}</p>}
    {!list && !error && <p className="notice" role="status">Loading your posts…</p>}
    {list?.items.length === 0 && <p className="notice">You have not written any posts yet.</p>}
    {list && list.items.length > 0 && <ul className="booking-list">{list.items.map((post) => <li key={post.id} className="notice booking-row">
      <div>
        <h2>{post.status === "published" && !post.hidden ? <Link href={`/community/posts/${post.id}`}>{post.title}</Link> : post.title}</h2>
        <p className="muted">{post.status === "published" ? `Published ${postDate(post)}` : `Draft · last saved ${new Date(post.updatedAt).toLocaleDateString()}`} · {post.likeCount} {post.likeCount === 1 ? "like" : "likes"} · {post.commentCount} {post.commentCount === 1 ? "comment" : "comments"}</p>
        {post.hidden && <p className="field-error">Hidden by an administrator: only you and administrators can see it.</p>}
      </div>
      <div className="booking-row-side">
        <span className={`badge ${post.status === "published" ? "status-confirmed" : "status-pending_payment"}`}>{post.status === "published" ? "Published" : "Draft"}</span>
        <Link href={`/community/edit/${post.id}`}>Edit</Link>
        <ConfirmButton label="Delete" title={`Delete “${post.title}”?`} message="The post, its images, comments and likes are removed. This cannot be undone."
          onConfirm={async () => {
            const response = await apiRequest(`/api/posts/${post.id}`, "DELETE", { confirm: true });
            if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "Could not delete the post.");
            await refreshPublicPost(post.id);
            await load();
          }} />
      </div>
    </li>)}</ul>}
    {list && list.totalPages > 1 && <nav className="pager" aria-label="Pages">
      {page > 1 ? <Link href={`/community/mine?page=${page - 1}`}>Previous</Link> : <span />}
      <span>Page {list.page} of {list.totalPages}</span>
      {page < list.totalPages ? <Link href={`/community/mine?page=${page + 1}`}>Next</Link> : <span />}
    </nav>}
  </section>;
}
