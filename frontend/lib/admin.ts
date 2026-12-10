"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { accountPath, currentAccount, type Account } from "./auth";
import { loginPath } from "./intent";

export { manage } from "./moderator";

/** A page of results as the admin endpoints return it (ten per page). */
export interface Page<T> { page: number; pageSize: number; totalItems: number; totalPages: number; items: T[] }

export type Role = Account["role"];
export type AccountStatus = "active" | "suspended" | "deactivated";
export type ProviderType = "airline" | "hotel";
export type ContentType = "post" | "comment" | "review" | "itinerary";

export interface AdminAccount {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: AccountStatus;
  mustChangePassword: boolean;
  assignedProviderId?: string;
  createdAt: string;
}

export interface AdminProvider { id: string; type: ProviderType; name: string; isActive: boolean }

export const roleLabel: Record<Role, string> = {
  traveler: "Traveler",
  airline_moderator: "Airline moderator",
  hotel_moderator: "Hotel moderator",
  admin: "Administrator",
};

export const statusLabel: Record<AccountStatus, string> = { active: "Active", suspended: "Suspended", deactivated: "Deactivated" };

export const contentLabel: Record<ContentType, string> = { post: "Post", comment: "Comment", review: "Review", itinerary: "Itinerary" };

/** Builds a query string from the filters that have a value. */
export function query(values: Record<string, string | number | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== "") params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : "";
}

export const dateTime = (value: string) => new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

/**
 * The signed-in administrator. Other roles go to their own home, guests
 * sign in first, and an admin with a temporary password changes it first.
 */
export function useAdmin(returnTo: string) {
  const router = useRouter();
  const [account, setAccount] = useState<Account>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    currentAccount().then(async (response) => {
      if (response.status === 401) return router.replace(loginPath(returnTo, true));
      if (!response.ok) throw new Error();
      const user: Account = await response.json();
      if (user.role !== "admin" || user.mustChangePassword) return router.replace(accountPath(user.role));
      if (active) setAccount(user);
    }).catch(() => { if (active) setError("Could not load your account. Refresh to try again."); });
    return () => { active = false; };
  }, [returnTo, router]);
  return { account, error };
}
