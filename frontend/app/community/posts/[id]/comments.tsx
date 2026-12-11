"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest, currentAccount, errorMessages, type Account } from "../../../../lib/auth";
import type { Comment, CommentList } from "../../../../lib/blog";
import { loginPath } from "../../../../lib/intent";
import { ConfirmButton } from "../../../_components/confirm-button";
import { ReportButton } from "../../../_components/report-button";

const LIMIT = 500;

function CommentItem({ comment, mine, postId, reload }: { comment: Comment; mine: boolean; postId: string; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(comment.body);
  const [error, setError] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!body.trim() || body.length > LIMIT) return setError(`Comments need 1 to ${LIMIT} characters.`);
    const response = await apiRequest(`/api/comments/${comment.id}`, "PATCH", { body: body.trim() });
    if (!response.ok) return setError((await errorMessages(response)).join(" ") || "Could not save the comment.");
    setEditing(false);
    await reload();
  }

  return <li className="review">
    <p><strong>{comment.authorName}</strong> · <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleString()}</time>{comment.updatedAt !== comment.createdAt && " · edited"}</p>
    {editing ? <form className="auth-form" onSubmit={save}>
      <textarea rows={3} maxLength={LIMIT} value={body} onChange={(event) => setBody(event.target.value)} aria-label="Edit comment" />
      <span className="muted">{body.length} / {LIMIT}</span>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="account-actions"><button type="submit">Save</button><button type="button" onClick={() => { setEditing(false); setBody(comment.body); }}>Cancel</button></div>
    </form> : <p>{comment.body}</p>}
    <div className="inline-actions">
      {mine ? <>
        {!editing && <button type="button" className="link-button" onClick={() => setEditing(true)}>Edit</button>}
        <ConfirmButton label="Delete" title="Delete your comment?" message="It is removed from the post. This cannot be undone."
          onConfirm={async () => {
            const response = await apiRequest(`/api/comments/${comment.id}`, "DELETE", { confirm: true });
            if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "Could not delete the comment.");
            await reload();
          }} />
      </> : <ReportButton type="comment" id={comment.id} returnTo={`/community/posts/${postId}`} />}
    </div>
  </li>;
}

/** BLG-05, BLG-07: chronological comments; travelers add, edit and delete their own. */
export function Comments({ postId, initial }: { postId: string; initial: CommentList }) {
  const [list, setList] = useState(initial);
  const [page, setPage] = useState(initial.page);
  const [account, setAccount] = useState<Account | null>();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // The page around this list is cached (ISR), so read the current comments.
  useEffect(() => {
    fetch(`/api/posts/${postId}/comments?page=${initial.page}`, { cache: "no-store" })
      .then(async (response) => { if (response.ok) setList(await response.json()); })
      .catch(() => undefined);
  }, [postId, initial.page]);

  useEffect(() => {
    currentAccount().then(async (response) => setAccount(response.ok ? await response.json() : null)).catch(() => setAccount(null));
  }, []);

  const load = useCallback(async (next = page) => {
    const response = await fetch(`/api/posts/${postId}/comments?page=${next}`, { cache: "no-store" });
    if (response.ok) { setList(await response.json()); setPage(next); }
  }, [postId, page]);

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!body.trim()) return setError("Write something first.");
    if (body.length > LIMIT) return setError(`Keep comments to ${LIMIT} characters.`);
    setBusy(true);
    setError("");
    try {
      const response = await apiRequest(`/api/posts/${postId}/comments`, "POST", { body: body.trim() });
      if (!response.ok) throw new Error((await errorMessages(response)).join(" "));
      setBody("");
      // New comments are the newest, so show the last page.
      const first: CommentList = await (await fetch(`/api/posts/${postId}/comments?page=1`, { cache: "no-store" })).json();
      await load(Math.max(1, first.totalPages));
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : "Could not post the comment.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="notice" aria-labelledby="comments-title">
    <h2 id="comments-title">{list.totalItems} {list.totalItems === 1 ? "comment" : "comments"}</h2>
    {list.items.length === 0 && <p className="muted">No comments yet.</p>}
    <ul className="review-list">{list.items.map((comment) => <CommentItem key={comment.id} comment={comment} postId={postId}
      mine={!!account && comment.authorId === account.id} reload={() => load()} />)}</ul>
    {list.totalPages > 1 && <nav className="pager" aria-label="Comment pages">
      <button type="button" onClick={() => load(page - 1)} disabled={page <= 1}>Earlier</button>
      <span>Page {page} of {list.totalPages}</span>
      <button type="button" onClick={() => load(page + 1)} disabled={page >= list.totalPages}>Later</button>
    </nav>}
    {account === null && <p><Link href={loginPath(`/community/posts/${postId}`)}>Sign in</Link> to comment, like or report.</p>}
    {account && <form className="auth-form" onSubmit={add}>
      <label className="auth-field">Add a comment<textarea rows={3} maxLength={LIMIT} value={body} onChange={(event) => setBody(event.target.value)} /></label>
      <span className="muted">{body.length} / {LIMIT}</span>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button type="submit" disabled={busy}>{busy ? "Posting…" : "Post comment"}</button>
    </form>}
  </section>;
}
