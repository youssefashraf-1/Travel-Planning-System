import Link from "next/link";
import { postDate, type PostSummary } from "../../lib/blog";

/** BLG-02, BLG-09: one post in a list, with excerpt and clickable tags. */
export function PostCard({ post, showAuthor = true }: { post: PostSummary; showAuthor?: boolean }) {
  const cover = post.images[0];
  return <li className="post-card">
    {cover && <img src={cover.url} alt="" className="post-cover" />}
    <div>
      <h2><Link href={`/community/posts/${post.id}`}>{post.title}</Link></h2>
      <p className="muted">{showAuthor && <><Link href={`/authors/${post.author.id}`}>{post.author.name}</Link> · </>}<time dateTime={post.publishedAt ?? post.createdAt}>{postDate(post)}</time> · {post.likeCount} {post.likeCount === 1 ? "like" : "likes"} · {post.commentCount} {post.commentCount === 1 ? "comment" : "comments"}</p>
      <p>{post.excerpt}</p>
      {post.tags.length > 0 && <ul className="chips">{post.tags.map((tag) => <li key={tag}><Link href={`/community?tag=${encodeURIComponent(tag)}`}>#{tag}</Link></li>)}</ul>}
    </div>
  </li>;
}
