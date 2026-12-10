import type { Metadata } from "next";
import { NotificationList } from "./notification-list";

export const metadata: Metadata = { title: "Notifications · Atlas", robots: { index: false } };

export default function NotificationsPage() {
  return <NotificationList />;
}
