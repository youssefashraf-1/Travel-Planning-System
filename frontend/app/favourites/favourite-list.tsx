"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { manage, query, type Page } from "../../lib/admin";
import { accountPath, currentAccount, type Account } from "../../lib/auth";
import { favouritePath, type Favourite, type FavouriteType } from "../../lib/favourites";
import { loginPath } from "../../lib/intent";
import { ConfirmButton } from "../_components/confirm-button";
import { Pager } from "../_components/pager";

/** BON-02 (optional): the traveler's saved hotels and trips. */
export function FavouriteList() {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [type, setType] = useState<FavouriteType | "">("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Page<Favourite>>();
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    currentAccount().then(async (response) => {
      if (response.status === 401) return router.replace(loginPath("/favourites", true));
      if (!response.ok) throw new Error();
      const account: Account = await response.json();
      if (account.role !== "traveler" || account.mustChangePassword) return router.replace(accountPath(account.role));
      if (active) setReady(true);
    }).catch(() => { if (active) setError("Could not load your account. Refresh to try again."); });
    return () => { active = false; };
  }, [router]);

  const load = useCallback(async () => {
    try { setList(await manage<Page<Favourite>>(`/api/favourites${query({ type, page })}`)); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load your favourites."); }
  }, [type, page]);
  useEffect(() => { if (ready) void load(); }, [ready, load]);

  if (!ready) return <p className="notice" role={error ? "alert" : "status"}>{error || "Loading your favourites…"}</p>;
  return <section className="booking-panel">
    <h1>Favourites</h1>
    <div className="tabs" role="group" aria-label="Show">
      {([["", "All"], ["hotel", "Hotels"], ["itinerary", "Trips"]] as const).map(([value, label]) =>
        <button key={value} type="button" className="tab-button" aria-pressed={type === value} onClick={() => { setType(value); setPage(1); }}>{label}</button>)}
    </div>
    {error && <p className="field-error" role="alert">{error}</p>}
    {list?.items.length === 0 && <p className="muted">Nothing saved yet. Use <strong>Save to favourites</strong> on a <Link href="/hotels">hotel</Link> or a <Link href="/explore">shared trip</Link>.</p>}
    {list && list.items.length > 0 && <ul className="report-list">{list.items.map((f) => <li key={`${f.type}-${f.id}`} className="notice favourite-item">
      {f.photoUrl && <img src={f.photoUrl} alt="" className="favourite-thumb" />}
      <div>
        <p><span className="badge">{f.type === "hotel" ? "Hotel" : "Trip"}</span>{!f.available && <> <span className="badge status-suspended">No longer available</span></>}</p>
        <h2>{f.available ? <Link href={favouritePath(f)}>{f.title}</Link> : f.title}</h2>
        <p className="muted">{f.subtitle}</p>
        <ConfirmButton label="Remove" title={`Remove ${f.title}?`} confirmLabel="Yes, remove" message="It is removed from your favourites only."
          onConfirm={async () => { await manage(`/api/favourites/${f.type}/${f.id}`, "DELETE"); await load(); }} />
      </div>
    </li>)}</ul>}
    {list && <Pager page={list.page} totalPages={list.totalPages} go={setPage} />}
  </section>;
}
