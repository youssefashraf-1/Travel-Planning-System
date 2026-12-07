"use client";

import { useRef, useState, type FormEvent } from "react";
import { changePassword, errorMessages, profileRequest, validPassword, type Account } from "../../../lib/auth";

export interface Profile extends Account {
  phone?: string;
  preferredCurrency?: string;
}

type Feedback = { error?: boolean; text: string };

async function responseError(response: Response, fallback: string) {
  return (await errorMessages(response)).join(" ") || fallback;
}

export function AccountSettings({ profile, save, expired, deactivated }: {
  profile: Profile;
  save: (profile: Profile) => void;
  expired: () => void;
  deactivated: () => void;
}) {
  const [profileFeedback, setProfileFeedback] = useState<Feedback>();
  const [deactivationFeedback, setDeactivationFeedback] = useState<Feedback>();
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  async function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const name = String(fields.get("name") ?? "").trim();
    const phone = String(fields.get("phone") ?? "").trim() || null;
    const preferredCurrency = String(fields.get("preferredCurrency") ?? "").trim().toUpperCase() || null;
    setBusy(true);
    setProfileFeedback(undefined);
    try {
      const response = await profileRequest("PATCH", { name, phone, preferredCurrency });
      if (response.status === 401) return expired();
      if (!response.ok) throw new Error(await responseError(response, "Could not save your profile."));
      save(await response.json());
      setProfileFeedback({ text: "Profile saved." });
    } catch (error) {
      setProfileFeedback({ error: true, text: error instanceof Error ? error.message : "Could not save your profile." });
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setDeactivationFeedback(undefined);
    setBusy(true);
    try {
      const response = await profileRequest("DELETE", { currentPassword: fields.get("currentPassword"), confirm: true });
      if (response.status === 401) return expired();
      if (!response.ok) throw new Error(await responseError(response, "Could not deactivate your account."));
      form.reset();
      dialog.current?.close();
      deactivated();
    } catch (error) {
      setDeactivationFeedback({ error: true, text: error instanceof Error ? error.message : "Could not deactivate your account." });
    } finally {
      setBusy(false);
    }
  }

  return <>
    <h2>Profile</h2>
    <form className="auth-form" method="post" onSubmit={update}>
      <label className="auth-field">Full name<input name="name" autoComplete="name" defaultValue={profile.name} maxLength={100} required /></label>
      <label className="auth-field">Phone number<input name="phone" type="tel" autoComplete="tel" defaultValue={profile.phone} maxLength={25} /></label>
      <label className="auth-field">Preferred currency<input name="preferredCurrency" defaultValue={profile.preferredCurrency} placeholder="EGP" pattern="[A-Za-z]{3}" maxLength={3} /></label>
      <p className="muted">Enter a supported three-letter currency code, or leave it blank.</p>
      <FeedbackMessage feedback={profileFeedback} />
      <button disabled={busy}>Save profile</button>
    </form>
    <h2>Deactivate account</h2>
    <p>Deactivation signs you out of all sessions and hides your public posts and itineraries.</p>
    <button className="danger-button" type="button" onClick={() => {
      setDeactivationFeedback(undefined);
      dialog.current?.showModal();
    }}>Deactivate my account</button>
    <dialog ref={dialog} aria-labelledby="deactivate-title" onClose={() => dialog.current?.querySelector("form")?.reset()}>
      <h2 id="deactivate-title">Deactivate your account?</h2>
      <p>Upcoming confirmed bookings must be cancelled or completed before deactivation. Enter your password to confirm.</p>
      <form className="auth-form" method="post" onSubmit={deactivate}>
        <label className="auth-field">Current password<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
        <FeedbackMessage feedback={deactivationFeedback} />
        <div className="account-actions">
          <button type="button" onClick={() => dialog.current?.close()} disabled={busy}>Keep account</button>
          <button className="danger-button" disabled={busy}>Confirm deactivation</button>
        </div>
      </form>
    </dialog>
  </>;
}

export function PasswordForm({ forced, expired, changed }: {
  forced: boolean;
  expired: () => void;
  changed: () => void;
}) {
  const [feedback, setFeedback] = useState<Feedback>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const current = String(fields.get("currentPassword") ?? "");
    const next = String(fields.get("newPassword") ?? "");
    if (!validPassword(next) || next === current) {
      setFeedback({ error: true, text: "Choose a different password with 8–128 characters, including a letter and a digit." });
      return;
    }
    setFeedback(undefined);
    setBusy(true);
    try {
      const response = await changePassword(current, next);
      if (response.status === 401) return expired();
      if (!response.ok) throw new Error(await responseError(response, "Could not change your password."));
      form.reset();
      setFeedback({ text: "Password changed." });
      changed();
    } catch (error) {
      setFeedback({ error: true, text: error instanceof Error ? error.message : "Could not change your password." });
    } finally {
      setBusy(false);
    }
  }

  return <>
    <h2>{forced ? "Set a new password to continue" : "Change password"}</h2>
    <form className="auth-form" method="post" onSubmit={submit}>
      <label className="auth-field">Current password<input name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required /></label>
      <label className="auth-field">New password<input name="newPassword" type="password" autoComplete="new-password" maxLength={128} required /></label>
      <FeedbackMessage feedback={feedback} />
      <button disabled={busy}>Change password</button>
    </form>
  </>;
}

function FeedbackMessage({ feedback }: { feedback?: Feedback }) {
  if (!feedback) return null;
  return <p className="notice" role={feedback.error ? "alert" : "status"}>{feedback.text}</p>;
}
