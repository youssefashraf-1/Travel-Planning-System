"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { validPassword } from "../../lib/auth";
import { dateTime, manage, query, roleLabel, statusLabel, type AccountStatus, type AdminAccount, type AdminProvider, type Page, type Role } from "../../lib/admin";
import { ConfirmButton } from "../_components/confirm-button";
import { Pager } from "../_components/pager";

const passwordHint = "8–128 characters with at least one letter and one number.";

/** ACC-07a: the admin sets a temporary password the user must change at next login. */
function ResetPassword({ account, done }: { account: AdminAccount; done: (text: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const temporaryPassword = String(new FormData(form).get("temporaryPassword") ?? "");
    if (!validPassword(temporaryPassword)) return setError(passwordHint);
    setBusy(true);
    setError("");
    try {
      await manage(`/api/admin/users/${account.id}/reset-password`, "POST", { temporaryPassword });
      form.reset();
      dialog.current?.close();
      done(`${account.name}'s password was reset. Share the temporary password privately; they must change it when they next sign in.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reset the password.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className="link-button" onClick={() => { setError(""); dialog.current?.showModal(); }}>Reset password</button>
    <dialog ref={dialog} aria-label={`Reset password for ${account.name}`}>
      <h2>Reset password for {account.name}</h2>
      <p>Their open sessions end now. At the next sign-in they must choose a new password.</p>
      <form className="auth-form" onSubmit={submit}>
        <label className="auth-field">Temporary password<input name="temporaryPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
        <p className="muted">{passwordHint}</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        <div className="account-actions">
          <button disabled={busy}>{busy ? "Resetting…" : "Reset password"}</button>
          <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>Cancel</button>
        </div>
      </form>
    </dialog>
  </>;
}

/** Every airline or hotel, for choosing the moderator's provider. */
async function allProviders(type: "airline" | "hotel") {
  const first = await manage<Page<AdminProvider>>(`/api/admin/providers/${type}`);
  const rest = await Promise.all(Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, index) =>
    manage<Page<AdminProvider>>(`/api/admin/providers/${type}?page=${index + 2}`)));
  return [first, ...rest].flatMap((page) => page.items);
}

/** ACC-13: a moderator with a temporary password and exactly one provider. */
function CreateModerator({ created }: { created: (text: string) => void }) {
  const [role, setRole] = useState<"airline_moderator" | "hotel_moderator">("airline_moderator");
  const [providers, setProviders] = useState<AdminProvider[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setProviders(undefined);
    allProviders(role === "airline_moderator" ? "airline" : "hotel")
      .then((list) => { if (active) setProviders(list); })
      .catch(() => { if (active) setError("Could not load the providers."); });
    return () => { active = false; };
  }, [role]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const body = {
      name: String(fields.get("name") ?? "").trim(),
      email: String(fields.get("email") ?? "").trim(),
      role,
      providerId: String(fields.get("providerId") ?? ""),
      temporaryPassword: String(fields.get("temporaryPassword") ?? ""),
    };
    if (!body.providerId) return setError("Choose the provider this moderator manages.");
    if (!validPassword(body.temporaryPassword)) return setError(`Temporary password: ${passwordHint}`);
    setBusy(true);
    setError("");
    try {
      await manage("/api/admin/moderators", "POST", body);
      form.reset();
      created(`${roleLabel[role]} ${body.name} was created. They must change the temporary password when they first sign in.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create the moderator.");
    } finally {
      setBusy(false);
    }
  }

  return <details className="notice admin-create">
    <summary>Create a moderator</summary>
    <form className="auth-form" onSubmit={submit}>
      <label className="auth-field">Full name<input name="name" required maxLength={100} autoComplete="off" /></label>
      <label className="auth-field">Email<input name="email" type="email" required maxLength={254} autoComplete="off" /></label>
      <label className="auth-field">Role<select value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
        <option value="airline_moderator">Airline moderator</option>
        <option value="hotel_moderator">Hotel moderator</option>
      </select></label>
      <label className="auth-field">{role === "airline_moderator" ? "Airline" : "Hotel"}<select name="providerId" required disabled={!providers} defaultValue="">
        <option value="" disabled>{providers ? "Choose one" : "Loading…"}</option>
        {providers?.map((p) => <option key={p.id} value={p.id}>{p.name}{p.isActive ? "" : " (inactive)"}</option>)}
      </select></label>
      <label className="auth-field">Temporary password<input name="temporaryPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
      <p className="muted">{passwordHint} Share it with the moderator privately.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? "Creating…" : "Create moderator"}</button>
    </form>
  </details>;
}

/** ACC-14, ACC-15, ACC-16: the account directory with suspension and password reset. */
export function AccountsTab({ selfId }: { selfId: string }) {
  const [filters, setFilters] = useState({ search: "", role: "", status: "" });
  const [page, setPage] = useState(1);
  const [list, setList] = useState<Page<AdminAccount>>();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setError("");
    try { setList(await manage<Page<AdminAccount>>(`/api/admin/accounts${query({ ...filters, page })}`)); }
    catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load the accounts."); }
  }, [filters, page]);
  useEffect(() => { void load(); }, [load]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setPage(1);
    setFilters({ search: String(fields.get("search") ?? "").trim(), role: String(fields.get("role") ?? ""), status: String(fields.get("status") ?? "") });
  }

  async function setStatus(account: AdminAccount, action: "suspend" | "reactivate") {
    await manage(`/api/admin/accounts/${account.id}/${action}`, "PATCH");
    setMessage(action === "suspend" ? `${account.name} is suspended and was signed out.` : `${account.name} can sign in again.`);
    await load();
  }

  const done = (text: string) => { setMessage(text); void load(); };

  return <section aria-label="Accounts">
    <CreateModerator created={done} />
    <form className="inline-form" onSubmit={search} role="search">
      <label className="auth-field inline-field">Name or email<input name="search" type="search" maxLength={100} defaultValue={filters.search} /></label>
      <label className="auth-field inline-field">Role<select name="role" defaultValue={filters.role}>
        <option value="">All roles</option>{(Object.keys(roleLabel) as Role[]).map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}
      </select></label>
      <label className="auth-field inline-field">Status<select name="status" defaultValue={filters.status}>
        <option value="">All</option>{(Object.keys(statusLabel) as AccountStatus[]).map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
      </select></label>
      <button>Search</button>
    </form>
    {message && <p className="notice" role="status">{message}</p>}
    {error && <p className="field-error" role="alert">{error}</p>}
    {list && <p className="muted">{list.totalItems} account{list.totalItems === 1 ? "" : "s"}</p>}
    {list?.items.length === 0 && <p className="muted">No accounts match.</p>}
    {list && list.items.length > 0 && <table className="room-table">
      <thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col">Registered</th><th scope="col">Actions</th></tr></thead>
      <tbody>{list.items.map((a) => <tr key={a.id}>
        <td data-label="Name">{a.name}{a.mustChangePassword && <> <span className="badge">Temporary password</span></>}</td>
        <td data-label="Email">{a.email}</td>
        <td data-label="Role">{roleLabel[a.role]}</td>
        <td data-label="Status"><span className={`badge status-${a.status}`}>{statusLabel[a.status]}</span></td>
        <td data-label="Registered">{dateTime(a.createdAt)}</td>
        <td data-label="Actions" className="row-actions">
          {a.role === "admin" || a.id === selfId ? <span className="muted">—</span> : <>
            {a.status === "active" && <ConfirmButton label="Suspend" title={`Suspend ${a.name}?`} confirmLabel="Yes, suspend"
              message="They are signed out now and cannot sign in until reactivated. Existing bookings stay valid and they are notified."
              onConfirm={() => setStatus(a, "suspend")} />}
            {a.status === "suspended" && <ConfirmButton label="Reactivate" title={`Reactivate ${a.name}?`} confirmLabel="Yes, reactivate" className="link-button"
              message="They can sign in again and are notified." onConfirm={() => setStatus(a, "reactivate")} />}
            {a.status !== "deactivated" && <ResetPassword account={a} done={done} />}
          </>}
        </td>
      </tr>)}</tbody>
    </table>}
    {list && <Pager page={list.page} totalPages={list.totalPages} go={setPage} />}
  </section>;
}
