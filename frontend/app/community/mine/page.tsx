import type { Metadata } from "next";
import { MyPosts } from "./my-posts";

export const metadata: Metadata = { title: "My posts · Atlas" };

export default async function MyPostsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { page } = await searchParams;
  return <MyPosts page={Math.max(1, Number.parseInt(page ?? "1", 10) || 1)} />;
}
