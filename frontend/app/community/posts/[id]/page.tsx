import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackendHttpError, getBackend } from "../../../../lib/backend";
import { postDate, type PostDetails } from "../../../../lib/blog";
import { ReportButton } from "../../../_components/report-button";
import { Comments } from "./comments";
import { LikeButton } from "./like-button";

/**
 * BLG-02, rendering plan: a published post is the same for every reader, so it
 * uses ISR. Pages are built on first visit, cached, and refreshed at most every
 * REVALIDATE seconds; edits, deletes and moderation made through this site also
 * clear the cached copy at once (app/_actions/revalidate-post.ts). Likes and
 * comments are client components that read fresh data in the browser.
 */
export const revalidate = 60;

/** No posts are built at deploy time; each one is generated on first request. */
export async function generateStaticParams() {
  return [];
}

const load = (id: string) => getBackend<PostDetails>(`/api/posts/${id}`, undefined, { revalidate });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const post = /^[a-f\d]{24}$/i.test(id) ? await load(id).catch(() => undefined) : undefined;
  return post ? { title: `${post.title} · Atlas`, description: post.excerpt, openGraph: { title: post.title, description: post.excerpt, images: post.images[0] ? [post.images[0].url] : undefined } } : { title: "Post · Atlas", robots: { index: false } };
}

/** BLG-02: a published post. Drafts and hidden posts are 404 here. */
export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  let post: PostDetails;
  try {
    post = await load(id);
  } catch (error) {
    if (error instanceof BackendHttpError && error.status === 404) notFound();
    // Throw instead of rendering a notice, so an outage is never cached:
    // readers keep the last good copy, or see error.tsx with a retry.
    throw error;
  }
  return <article className="booking-panel post">
    <p className="eyebrow"><Link href="/community">Community</Link></p>
    <h1>{post.title}</h1>
    <p className="muted">By <Link href={`/authors/${post.author.id}`}>{post.author.name}</Link> · <time dateTime={post.publishedAt ?? post.createdAt}>{postDate(post)}</time></p>
    {post.tags.length > 0 && <ul className="chips">{post.tags.map((tag) => <li key={tag}><Link href={`/community?tag=${encodeURIComponent(tag)}`}>#{tag}</Link></li>)}</ul>}
    {post.images.length > 0 && <div className="hotel-photos">{post.images.map((image, index) => <img key={image.id} src={image.url} alt={`${post.title} image ${index + 1}`} />)}</div>}
    <div className="post-body">{post.body.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
    {post.itinerary && <p className="notice">Trip from this story: <Link href={`/explore/${post.itinerary.id}`}>{post.itinerary.title}</Link> · {post.itinerary.dayCount} days</p>}
    <div className="post-actions">
      <LikeButton postId={post.id} initialCount={post.likeCount} />
      <ReportButton type="post" id={post.id} returnTo={`/community/posts/${post.id}`} />
    </div>
    <Comments postId={post.id} initial={post.comments} />
  </article>;
}
