"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { dateTime, manage, query, type Page } from "../../lib/admin";
import { accountPath, currentAccount, type Account } from "../../lib/auth";
import { loginPath } from "../../lib/intent";
import { announceUnread } from "../../lib/notifications";
import { Pager } from "../_components/pager";

interface Notification {
  id: string;
  type: string;
  subjectModel: string;
  subjectId: string;
  title: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

const typeLabel: Record<string, string> = {
  booking_confirmed: "Confirmed",
  booking_cancelled: "Cancelled",
  refund_updated: "Refund",
  flight_schedule_changed: "Schedule change",
  account_status_changed: "Account",
  provider_status_changed: "Provider",
};

/** Where the notification's subject can be opened, when there is a page for it. */
function subjectPath(n: Notification) {
  if (n.subjectModel === "FlightBooking") return `/flight-bookings/${n.subjectId}`;
  if (n.subjectModel === "HotelBooking") return `/hotel-bookings/${n.subjectId}`;
  if (n.subjectModel === "Airline") return "/manage/airline";
  if (n.subjectModel === "Hotel") return "/manage/hotel";
  return undefined;
}

/** GEN-01: my notifications, newest first, with unread count and mark as read. */
export function NotificationList() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Page<Notification> & { unreadCount: number }>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    currentAccount().then(async (response) => {
      if (response.status === 401) return router.replace(loginPath("/notifications", true));
      if (!response.ok) throw new Error();
      const account: Account = await response.json();
      if (account.mustChangePassword) return router.replace(accountPath(account.role));
      if (active) setReady(true);
    }).catch(() => { if (active) setError("Could not load your account. Refresh to try again."); });
    return () => { active = false; };
  }, [router]);

  const load = useCallback(async () => {
    setError("");
    try {
      const loaded = await manage<Page<Notification> & { unreadCount: number }>(`/api/notifications${query({ page, unread: unreadOnly ? "true" : undefined })}`);
      setList(loaded);
      announceUnread(loaded.unreadCount);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load your notifications.");
    }
  }, [page, unreadOnly]);
  useEffect(() => { if (ready) void load(); }, [ready, load]);

  async function markRead(id: string) {
    try { await manage(`/api/notifications/${id}/read`, "PATCH"); await load(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not mark it as read."); }
  }

  async function markAll() {
    try { await manage("/api/notifications/read-all", "PATCH"); setPage(1); await load(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not mark them as read."); }
  }

  if (!ready) return <p className="notice" role={error ? "alert" : "status"}>{error || "Loading your notifications…"}</p>;

  return <section className="booking-panel">
    <h1>Notifications</h1>
    <div className="inline-form">
      <p role="status">{list ? (list.unreadCount ? `${list.unreadCount} unread` : "You are all caught up.") : "Loading…"}</p>
      <label className="check-field"><input type="checkbox" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} /> Unread only</label>
      {!!list?.unreadCount && <button type="button" onClick={markAll}>Mark all as read</button>}
    </div>
    {error && <p className="field-error" role="alert">{error}</p>}
    {list?.items.length === 0 && <p className="muted">{unreadOnly ? "No unread notifications." : "No notifications yet. Booking, refund and account updates will appear here."}</p>}
    {list && list.items.length > 0 && <ul className="notification-list">{list.items.map((n) => {
      const path = subjectPath(n);
      return <li key={n.id} className={`notice notification${n.readAt ? "" : " unread"}`}>
        <p><span className="badge">{typeLabel[n.type] ?? "Update"}</span> {!n.readAt && <span className="badge status-active">New</span>} <span className="muted">{dateTime(n.createdAt)}</span></p>
        <h2>{n.title}</h2>
        <p>{n.message}</p>
        <div className="row-actions">
          {path && <Link href={path}>Open</Link>}
          {!n.readAt && <button type="button" className="link-button" onClick={() => markRead(n.id)}>Mark as read</button>}
        </div>
      </li>;
    })}</ul>}
    {list && <Pager page={list.page} totalPages={list.totalPages} go={setPage} />}
  </section>;
}
