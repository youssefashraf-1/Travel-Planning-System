"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { UNREAD_EVENT } from "../../lib/notifications";

/** GEN-01: the unread count in the header, shown only when signed in. */
export function NotificationBell() {
  const pathname = usePathname();
  const [unread, setUnread] = useState<number>();

  useEffect(() => {
    let active = true;
    fetch("/api/notifications/unread-count", { cache: "no-store" })
      .then(async (response) => {
        const body: { unreadCount?: number } = response.ok ? await response.json() : {};
        if (active) setUnread(body.unreadCount);
      })
      .catch(() => { if (active) setUnread(undefined); });
    return () => { active = false; };
  }, [pathname]);

  useEffect(() => {
    const update = (event: Event) => setUnread((event as CustomEvent<number>).detail);
    window.addEventListener(UNREAD_EVENT, update);
    return () => window.removeEventListener(UNREAD_EVENT, update);
  }, []);

  if (unread === undefined) return null;
  return <Link href="/notifications" className="notification-bell" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
    Notifications{unread > 0 && <span className="unread-count" aria-hidden="true">{unread > 99 ? "99+" : unread}</span>}
  </Link>;
}
