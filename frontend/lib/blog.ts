export type PostStatus = "draft" | "published";

export interface PostSummary {
  id: string;
  title: string;
  status: PostStatus;
  author: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  tags: string[];
  images: { id: string; url: string }[];
  likeCount: number;
  commentCount: number;
  excerpt: string;
  hidden: boolean;
}

export interface Comment {
  id: string;
  postId: string;
  body: string;
  authorName: string;
  authorId?: string;
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommentList { items: Comment[]; page: number; totalPages: number; totalItems: number }

export interface PostDetails extends PostSummary {
  body: string;
  itinerary?: { id: string; title: string; startDate: string; dayCount: number; visibility: string };
  comments: CommentList;
}

export interface PostList { items: PostSummary[]; page: number; totalPages: number; totalItems: number }

export interface AuthorPage {
  id: string;
  name: string;
  joinedAt: string;
  posts: PostList;
  itineraries: { items: { id: string; title: string; countryCodes: string[]; startDate: string; numberOfDays: number }[]; page: number; totalPages: number; totalItems: number };
}

export const MAX_TAGS = 5;
export const MAX_TAG_LENGTH = 30;

/** BLG-08: tags as typed (comma separated) → trimmed, lower-case, unique. */
export function parseTags(text: string) {
  return [...new Set(text.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean))];
}

export function tagsError(tags: string[]) {
  if (tags.length > MAX_TAGS) return `Use at most ${MAX_TAGS} tags.`;
  const long = tags.find((tag) => tag.length > MAX_TAG_LENGTH);
  return long ? `Tag “${long}” is longer than ${MAX_TAG_LENGTH} characters.` : "";
}

export const postDate = (post: Pick<PostSummary, "publishedAt" | "createdAt">) =>
  new Date(post.publishedAt ?? post.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
