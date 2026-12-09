import type { Metadata } from "next";
import Link from "next/link";
import { getBackend } from "../../lib/backend";
import type { PostList } from "../../lib/blog";
import { PostCard } from "./post-card";

export const metadata: Metadata = { title: "Community · Atlas", description: "Travel stories from Atlas travelers." };

type Params = Record<string, string | string[] | undefined>;
const text = (value: string | string[] | undefined) => (typeof value === "string" ? value.trim() : "");

/** BLG-02, BLG-08, BLG-09: public feed (newest first) and search (most interaction first). */
export default async function CommunityPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const keyword = text(params.keyword).slice(0, 100);
  const tag = text(params.tag).toLowerCase().slice(0, 30);
  const page = /^\d{1,4}$/.test(text(params.page)) ? text(params.page) : "1";
  const query = new URLSearchParams({ page });
  if (keyword) query.set("keyword", keyword);
  if (tag) query.set("tag", tag);
  const list = await getBackend<PostList>(keyword ? "/api/posts/search" : "/api/posts", query).catch(() => null);
  const href = (next: number) => { const q = new URLSearchParams(query); q.set("page", String(next)); return `/community?${q}`; };

  return <section className="booking-panel">
    <h1>{tag ? `#${tag}` : "Community"}</h1>
    <p className="muted">{keyword ? `Stories matching “${keyword}”, most liked and discussed first.` : "Travel stories, newest first."}</p>
    <div className="account-actions"><Link className="booking-link" href="/community/new">Write a post</Link><Link href="/community/mine">My posts</Link></div>
    <form className="search-form flight-search-form" action="/community" aria-label="Search posts">
      <label>Title, tag or author<input name="keyword" defaultValue={keyword} maxLength={100} /></label>
      <label>Tag<input name="tag" defaultValue={tag} maxLength={30} placeholder="e.g. egypt" /></label>
      <button type="submit">Search</button>
      {(keyword || tag) && <Link href="/community">Clear</Link>}
    </form>
    {!list && <p className="notice" role="alert">Posts are unavailable right now. Try again in a moment.</p>}
    {list && list.items.length === 0 && <p className="notice">No posts {keyword || tag ? "match this search" : "yet"}.</p>}
    {list && list.items.length > 0 && <ul className="post-list">{list.items.map((post) => <PostCard key={post.id} post={post} />)}</ul>}
    {list && list.totalPages > 1 && <nav className="pager" aria-label="Pages">
      {list.page > 1 ? <Link href={href(list.page - 1)}>Newer</Link> : <span />}
      <span>Page {list.page} of {list.totalPages}</span>
      {list.page < list.totalPages ? <Link href={href(list.page + 1)}>Older</Link> : <span />}
    </nav>}
  </section>;
}
