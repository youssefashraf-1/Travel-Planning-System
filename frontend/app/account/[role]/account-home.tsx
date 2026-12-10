"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { accountPath, authRequest, currentAccount, errorMessages, profileRequest, type Account } from "../../../lib/auth";
import { actionPath, loginPath } from "../../../lib/intent";
import { AccountSettings, PasswordForm, type Profile } from "./account-settings";
import { VerifyNotice } from "./verify-notice";

export function AccountHome({ path, title, returnTo }: { path: string; title: string; returnTo?: string }) {
  const router = useRouter();
  const [account, setAccount] = useState<Account>();
  const [profile, setProfile] = useState<Profile>();
  const [message, setMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let active = true;
    currentAccount().then(async (response) => {
      if (!active) return;
      if (response.status === 401) return router.replace(loginPath(returnTo, true));
      if (!response.ok) {
        const errors = await errorMessages(response);
        if (active) setMessage(errors.join(" ") || "Unable to load your account.");
        return;
      }
      const user: Account = await response.json();
      if (!active) return;
      if (accountPath(user.role) !== `/account/${path}`) return router.replace(accountPath(user.role));
      setAccount(user);
    }).catch(() => { if (active) setMessage("The account service is unavailable. Refresh to try again."); });
    return () => { active = false; };
  }, [path, returnTo, router]);

  const canLoadProfile = !!account && !account.mustChangePassword;
  useEffect(() => {
    if (!canLoadProfile) return;
    let active = true;
    profileRequest().then(async (response) => {
      if (!active) return;
      if (response.status === 401) return router.replace(loginPath(returnTo, true));
      if (!response.ok) throw new Error();
      const loaded: Profile = await response.json();
      if (active) setProfile(loaded);
    }).catch(() => { if (active) setProfileError("Unable to load your profile. Refresh to try again."); });
    return () => { active = false; };
  }, [canLoadProfile, returnTo, router]);

  async function logout() {
    setLeaving(true);
    try {
      const response = await authRequest("logout", "POST");
      if (!response.ok) throw new Error("Logout failed");
      setProfile(undefined);
      setAccount(undefined);
      router.replace("/login");
    } catch {
      setMessage("Could not sign you out. Try again.");
      setLeaving(false);
    }
  }

  function changedPassword() {
    if (!account?.mustChangePassword) return;
    if (returnTo && account.role === "traveler") {
      router.replace(returnTo);
    } else {
      setAccount({ ...account, mustChangePassword: false });
    }
  }

  const expire = () => router.replace(loginPath(returnTo, true));
  if (!account) return <p className="notice" role={message ? "alert" : "status"}>{message || "Loading your account…"}</p>;

  return (
    <section className="auth-panel">
      <h1>{title}</h1>
      <p>Signed in as <strong>{profile?.name ?? account.name}</strong></p>
      <p>{account.email}</p>
      {message && <p className="notice" role="alert">{message}</p>}
      <button type="button" onClick={logout} disabled={leaving}>{leaving ? "Signing out…" : "Log out"}</button>
      {!account.mustChangePassword && <>
        {account.role === "traveler" && account.emailVerified === false && <VerifyNotice />}
        {account.role === "traveler" && <p><Link href={actionPath("write-post")}>Write a post</Link> · <Link href="/favourites">My favourites</Link></p>}
        {account.role === "airline_moderator" && <p><Link className="booking-link" href="/manage/airline">Open airline dashboard</Link></p>}
        {account.role === "hotel_moderator" && <p><Link className="booking-link" href="/manage/hotel">Open hotel dashboard</Link></p>}
        {account.role === "admin" && <p><Link className="booking-link" href="/admin">Open admin dashboard</Link></p>}
        <p><Link href="/notifications">View notifications</Link></p>
        {profile ? (
          <AccountSettings
            profile={profile}
            save={setProfile}
            expired={expire}
            deactivated={() => router.replace("/login?reason=deactivated")}
          />
        ) : <p role={profileError ? "alert" : "status"}>{profileError || "Loading your profile…"}</p>}
      </>}
      <PasswordForm forced={account.mustChangePassword} expired={expire} changed={changedPassword} />
    </section>
  );
}
