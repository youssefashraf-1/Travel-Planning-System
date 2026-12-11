"use server";

import { revalidatePath } from "next/cache";

/**
 * BLG-02: published posts are served with ISR. After an edit, delete, hide or
 * image change made through this site, drop the cached copy at once instead
 * of waiting for the revalidation window. Only clears a cache entry; NestJS
 * still decides who can change what.
 */
export async function refreshPublicPost(id: string) {
  if (!/^[a-f\d]{24}$/i.test(id)) return;
  revalidatePath(`/community/posts/${id}`);
}
