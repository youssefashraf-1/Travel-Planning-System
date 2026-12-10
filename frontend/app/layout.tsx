import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { NotificationBell } from "./_components/notification-bell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Atlas",
  description: "Travel planning and booking",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="wordmark" aria-label="Atlas home">ATLAS</Link>
          <nav aria-label="Main navigation"><Link href="/flights">Flights</Link><Link href="/hotels">Hotels</Link><Link href="/explore">Explore trips</Link><Link href="/community">Community</Link><Link href="/trips">My trips</Link><Link href="/bookings/flights">My bookings</Link><NotificationBell /><Link href="/login">Sign in</Link><Link href="/register">Register</Link></nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
