"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { accountPath, currentAccount, type Account } from "../../lib/auth";
import { NotificationBell } from "./notification-bell";

/**
 * The right end of the header: Sign in and Register for guests, or the
 * notifications badge and the account home (plus Admin for admins).
 */
export function AccountLinks() {
  const pathname = usePathname();
  const [account, setAccount] = useState<Account | null>();

  // Renews an expired session once, so a signed-in user is not shown as a guest.
  useEffect(() => {
    let active = true;
    currentAccount()
      .then(async (response) => { const user = response.ok ? (await response.json()) as Account : null; if (active) setAccount(user); })
      .catch(() => { if (active) setAccount(null); });
    return () => { active = false; };
  }, [pathname]);

  if (!account) return <><Link href="/login">Sign in</Link><Link href="/register">Register</Link></>;
  return <>
    <NotificationBell />
    {account.role === "admin" && <Link href="/admin">Admin</Link>}
    <Link href={accountPath(account.role)}>My account</Link>
  </>;
}
