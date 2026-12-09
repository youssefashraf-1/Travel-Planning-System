"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { accountPath, apiRequest, currentAccount, errorMessages, withRenewal, type Account } from "./auth";
import { loginPath } from "./intent";

export type ModeratorRole = "airline_moderator" | "hotel_moderator";

/**
 * The signed-in moderator and the one provider they manage (ACC-14).
 * Other roles go to their own home; guests go to sign in.
 */
export function useModerator(role: ModeratorRole, returnTo: string) {
  const router = useRouter();
  const [state, setState] = useState<{ account: Account; providerId: string }>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    (async () => {
      const response = await currentAccount();
      if (response.status === 401) return router.replace(loginPath(returnTo, true));
      const account: Account = await response.json();
      if (account.role !== role) return router.replace(accountPath(account.role));
      if (account.mustChangePassword) return router.replace(accountPath(account.role));
      const profile = await apiRequest("/api/users/me");
      const { assignedProviderId } = (await profile.json()) as { assignedProviderId?: string };
      if (!assignedProviderId) throw new Error("No provider is assigned to your account. Ask an administrator.");
      if (active) setState({ account, providerId: assignedProviderId });
    })().catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Could not load your account."); });
    return () => { active = false; };
  }, [role, returnTo, router]);
  return { ...state, error };
}

/** JSON request that throws the backend's message on failure. */
export async function manage<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await apiRequest(path, method, body);
  if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "That did not work. Try again.");
  return (response.status === 204 ? undefined : await response.json()) as T;
}

/** Image upload (GEN-08): JPG or PNG up to 5 MB, field "image". */
export async function uploadImage<T>(path: string, file: File, method = "POST"): Promise<T> {
  if (!["image/jpeg", "image/png"].includes(file.type)) throw new Error("Use a JPG or PNG image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Images can be at most 5 MB.");
  const form = new FormData();
  form.append("image", file);
  const response = await withRenewal(() => fetch(path, { method, body: form }));
  if (!response.ok) throw new Error((await errorMessages(response)).join(" ") || "Could not upload the image.");
  return response.json() as Promise<T>;
}

export type Tier = { days: number; refundPercentage: number };

/** FLT-09, HTL-10: tiers need unique day thresholds and 0–100%. */
export function tiersError(tiers: Tier[]) {
  const days = tiers.map((tier) => tier.days);
  if (tiers.some((tier) => !Number.isInteger(tier.days) || tier.days < 0)) return "Days must be whole numbers, 0 or more.";
  if (tiers.some((tier) => !Number.isInteger(tier.refundPercentage) || tier.refundPercentage < 0 || tier.refundPercentage > 100)) return "Refunds must be whole percentages from 0 to 100.";
  if (new Set(days).size !== days.length) return "Each day threshold can be used once.";
  return "";
}
