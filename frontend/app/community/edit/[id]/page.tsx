import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostEditor } from "../../post-editor";

export const metadata: Metadata = { title: "Edit post · Atlas" };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  return <PostEditor id={id} />;
}
