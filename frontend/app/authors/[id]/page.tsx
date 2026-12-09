import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BackendHttpError, getBackend } from "../../../lib/backend";
import type { AuthorPage } from "../../../lib/blog";
import { PostCard } from "../../community/post-card";

const load = (id: string, page = "1", itinerariesPage = "1") =>
  getBackend<AuthorPage>(`/api/authors/${id}`, new URLSearchParams({ page, itinerariesPage }));

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const author = /^[a-f\d]{24}$/i.test(id) ? await load(id).catch(() => undefined) : undefined;
  return author ? { title: `${author.name} · Atlas`, description: `Travel stories and public trips by ${author.name}.` } : { title: "Author · Atlas" };
}

/** BLG-12: public author page with published posts and public itineraries. */
export default async function AuthorPageView({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string; trips?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  const page = /^\d{1,4}$/.test(query.page ?? "") ? query.page! : "1";
  const trips = /^\d{1,4}$/.test(query.trips ?? "") ? query.trips! : "1";
  let author: AuthorPage;
  try {
    author = await load(id, page, trips);
  } catch (error) {
    if (error instanceof BackendHttpError && error.status === 404) notFound();
    return <p className="notice" role="alert">This author page could not be loaded.</p>;
  }
  const href = (p: number, t: number) => `/authors/${id}?page=${p}&trips=${t}`;
  return <section className="booking-panel">
    <h1>{author.name}</h1>
    <p className="muted">Joined {new Date(author.joinedAt).toLocaleDateString(undefined, { year: "numeric", month: "long" })} · {author.posts.totalItems} published {author.posts.totalItems === 1 ? "post" : "posts"} · {author.itineraries.totalItems} public {author.itineraries.totalItems === 1 ? "trip" : "trips"}</p>
    <h2>Posts</h2>
    {author.posts.items.length === 0 ? <p className="notice">No published posts yet.</p>
      : <ul className="post-list">{author.posts.items.map((post) => <PostCard key={post.id} post={post} showAuthor={false} />)}</ul>}
    {author.posts.totalPages > 1 && <nav className="pager" aria-label="Post pages">
      {author.posts.page > 1 ? <Link href={href(author.posts.page - 1, author.itineraries.page)}>Newer posts</Link> : <span />}
      <span>Page {author.posts.page} of {author.posts.totalPages}</span>
      {author.posts.page < author.posts.totalPages ? <Link href={href(author.posts.page + 1, author.itineraries.page)}>Older posts</Link> : <span />}
    </nav>}
    <h2>Public trips</h2>
    {author.itineraries.items.length === 0 ? <p className="notice">No public trips yet.</p>
      : <ul className="booking-list">{author.itineraries.items.map((trip) => <li key={trip.id} className="notice">
        <h3><Link href={`/explore/${trip.id}`}>{trip.title}</Link></h3>
        <p className="muted">{trip.countryCodes.join(", ")} · {trip.numberOfDays} {trip.numberOfDays === 1 ? "day" : "days"} from {trip.startDate}</p>
      </li>)}</ul>}
    {author.itineraries.totalPages > 1 && <nav className="pager" aria-label="Trip pages">
      {author.itineraries.page > 1 ? <Link href={href(author.posts.page, author.itineraries.page - 1)}>Previous trips</Link> : <span />}
      <span>Page {author.itineraries.page} of {author.itineraries.totalPages}</span>
      {author.itineraries.page < author.itineraries.totalPages ? <Link href={href(author.posts.page, author.itineraries.page + 1)}>More trips</Link> : <span />}
    </nav>}
  </section>;
}
