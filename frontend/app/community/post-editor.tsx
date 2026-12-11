"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, errorMessages, withRenewal } from "../../lib/auth";
import { MAX_TAGS, parseTags, tagsError, type PostDetails, type PostStatus } from "../../lib/blog";
import { loginPath } from "../../lib/intent";
import { PostTrip } from "./post-trip";
import { reportFieldError } from "../_components/form-validation";
import { ConfirmButton } from "../_components/confirm-button";
import { refreshPublicPost } from "../_actions/revalidate-post";

const MAX_IMAGES = 5;

/**
 * BLG-01, BLG-04, BLG-08, BLG-10: write or edit a post with a required
 * title and body, up to five tags, Draft or Published, and up to five
 * JPG/PNG images (added once the post exists).
 */
export function PostEditor({ id }: { id?: string }) {
  const router = useRouter();
  const [post, setPost] = useState<PostDetails>();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState("");
  const [status, setStatus] = useState<PostStatus>("draft");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(!!id);
  const returnTo = id ? `/community/edit/${id}` : "/community/new";

  useEffect(() => {
    if (!id) {
      // Writing needs an account; send guests to sign in first.
      apiRequest("/api/posts/mine?page=1").then((response) => { if (response.status === 401) router.replace(loginPath(returnTo)); }).catch(() => undefined);
      return;
    }
    apiRequest(`/api/posts/mine/${id}`).then(async (response) => {
      if (response.status === 401) return router.replace(loginPath(returnTo, true));
      if (!response.ok) { setError("This post was not found, or it is not yours."); return; }
      const loaded: PostDetails = await response.json();
      setPost(loaded);
      setTitle(loaded.title);
      setBody(loaded.body);
      setTags(loaded.tags.join(", "));
      setStatus(loaded.status);
    }).catch(() => setError("Could not load the post.")).finally(() => setLoading(false));
  }, [id, returnTo, router]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const list = parseTags(tags);
    setError("");
    const form = event.currentTarget;
    if (!title.trim()) return reportFieldError(form, "title", "Enter a title.");
    if (!body.trim()) return reportFieldError(form, "body", "Write the story before saving.");
    const issue = tagsError(list);
    if (issue) return reportFieldError(form, "tags", issue);
    setSaving(true);
    setNotice("");
    try {
      const response = await apiRequest(id ? `/api/posts/${id}` : "/api/posts", id ? "PATCH" : "POST", { title: title.trim(), body: body.trim(), tags: list, status });
      if (response.status === 401) return router.replace(loginPath(returnTo, true));
      if (!response.ok) throw new Error((await errorMessages(response)).join(" "));
      const saved: PostDetails = await response.json();
      if (id) await refreshPublicPost(id);
      if (!id) return router.replace(`/community/edit/${saved.id}?created=1`);
      setPost(saved);
      setNotice(saved.status === "published" ? "Saved and published." : "Saved as a draft. Only you can see it.");
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : "Could not save the post.");
    } finally {
      setSaving(false);
    }
  }

  async function upload(file: File | undefined) {
    if (!file || !id) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) return setError("Use a JPG or PNG image.");
    if (file.size > 5 * 1024 * 1024) return setError("Images can be at most 5 MB.");
    setUploading(true);
    setError("");
    try {
      const form = new FormData();
      form.append("image", file);
      const response = await withRenewal(() => fetch(`/api/posts/${id}/images`, { method: "POST", body: form }));
      if (!response.ok) throw new Error((await errorMessages(response)).join(" "));
      setPost(await response.json());
      await refreshPublicPost(id);
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : "Could not upload the image.");
    } finally {
      setUploading(false);
    }
  }

  if (loading) return <p className="notice" role="status">Loading your post…</p>;
  const list = parseTags(tags);

  return <section className="booking-panel">
    <p className="eyebrow"><Link href="/community/mine">My posts</Link></p>
    <h1>{id ? "Edit post" : "Write a post"}</h1>
    <form className="auth-form notice" onSubmit={save}>
      <label className="auth-field">Title<input name="title" value={title} onChange={(event) => setTitle(event.target.value)} required /></label>
      <label className="auth-field">Story<textarea name="body" rows={12} value={body} onChange={(event) => setBody(event.target.value)} required /></label>
      <label className="auth-field">Tags (optional, comma separated)<input name="tags" value={tags} onChange={(event) => setTags(event.target.value)} placeholder="egypt, food, budget" /></label>
      <p className="muted">{list.length} / {MAX_TAGS} tags{list.length ? `: ${list.map((tag) => `#${tag}`).join(" ")}` : ""}</p>
      <fieldset className="rating-input">
        <legend>Status</legend>
        <label className="consent"><input type="radio" name="status" checked={status === "draft"} onChange={() => setStatus("draft")} /> Draft (only you)</label>
        <label className="consent"><input type="radio" name="status" checked={status === "published"} onChange={() => setStatus("published")} /> Published (everyone)</label>
      </fieldset>
      {error && <p className="field-error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div className="account-actions">
        <button type="submit" disabled={saving}>{saving ? "Saving…" : id ? "Save changes" : "Create post"}</button>
        {post?.status === "published" && <Link href={`/community/posts/${post.id}`}>View post</Link>}
      </div>
    </form>
    <section className="notice" aria-labelledby="images-title">
      <h2 id="images-title">Images</h2>
      {!id ? <p className="muted">Save the post first, then add up to {MAX_IMAGES} JPG or PNG images (5 MB each).</p> : <>
        {post && post.images.length > 0 && <div className="activity-images">{post.images.map((image) => <figure key={image.id}>
          <img src={image.url} alt="" />
          <ConfirmButton label="Remove" title="Remove this image?" message="The image is deleted from the post." confirmLabel="Remove image"
            onConfirm={async () => {
              const response = await apiRequest(`/api/posts/${id}/images/${image.id}`, "DELETE", { confirm: true });
              if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "Could not remove the image.");
              await refreshPublicPost(id);
              setPost(response.status === 204 ? { ...post, images: post.images.filter((item) => item.id !== image.id) } : await response.json());
            }} />
        </figure>)}</div>}
        {(post?.images.length ?? 0) < MAX_IMAGES
          ? <label className="booking-link file-label">{uploading ? "Uploading…" : "Add image"}
            <input type="file" accept="image/jpeg,image/png" hidden disabled={uploading} onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
          : <p className="muted">This post has the maximum of {MAX_IMAGES} images.</p>}
      </>}
    </section>
    {id && post && <PostTrip post={post} onPost={setPost} />}
  </section>;
}
