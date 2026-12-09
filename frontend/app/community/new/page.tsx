import type { Metadata } from "next";
import { PostEditor } from "../post-editor";

export const metadata: Metadata = { title: "Write a post · Atlas" };

export default function NewPostPage() {
  return <PostEditor />;
}
