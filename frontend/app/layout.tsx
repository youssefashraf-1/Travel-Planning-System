import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { AccountLinks } from "./_components/account-links";
import { FormValidation } from "./_components/form-validation";
import "./globals.css";

export const metadata: Metadata = {
  title: "Atlas",
  description: "Travel planning and booking",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <FormValidation />
        <a className="skip-link" href="#main-content">Skip to content</a>
        <header className="site-header">
          <Link href="/" className="wordmark" aria-label="Atlas home">ATLAS</Link>
          <nav aria-label="Main navigation"><Link href="/flights">Flights</Link><Link href="/hotels">Hotels</Link><Link href="/explore">Explore trips</Link><Link href="/community">Community</Link><Link href="/trips">My trips</Link><Link href="/bookings/flights">My bookings</Link><AccountLinks /></nav>
        </header>
        <main id="main-content" tabIndex={-1}>{children}</main>
      </body>
    </html>
  );
}
