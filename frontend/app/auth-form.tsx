"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { accountPath, authRequest, errorMessages, validPassword, type Account } from "../lib/auth";
import { loginPath } from "../lib/intent";

type Field = "name" | "email" | "password" | "acceptTermsAndPrivacy";
type Errors = Partial<Record<Field, string>>;

export function AuthForm({ mode, expired = false, deactivated = false, returnTo }: { mode: "register" | "login"; expired?: boolean; deactivated?: boolean; returnTo?: string }) {
  const register = mode === "register";
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [registered, setRegistered] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    const acceptTermsAndPrivacy = data.has("acceptTermsAndPrivacy");
    const local: Errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) local.email = "Enter a valid email address.";
    if (register && (!name || name.length > 100)) local.name = "Enter a name of up to 100 characters.";
    if (!password) local.password = "Enter your password.";
    else if (register && !validPassword(password)) {
      local.password = "Use 8–128 characters with at least one letter and one digit.";
    }
    if (register && !acceptTermsAndPrivacy) local.acceptTermsAndPrivacy = "Accept the terms and privacy policy to register.";
    setMessage("");
    setErrors(local);
    if (Object.keys(local).length) {
      event.currentTarget.querySelector<HTMLElement>(`[name="${Object.keys(local)[0]}"]`)?.focus();
      return;
    }

    setBusy(true);
    try {
      const response = await authRequest(mode, "POST", register ? { name, email, password, acceptTermsAndPrivacy } : { email, password });
      if (response.ok) {
        if (register) setRegistered(true);
        else {
          const account: Account = await response.json();
          const home = accountPath(account.role);
          const destination = account.role === "traveler" ? returnTo : undefined;
          router.replace(account.mustChangePassword && destination
            ? `${home}?returnTo=${encodeURIComponent(destination)}`
            : destination ?? home);
        }
        return;
      }
      const messages = await errorMessages(response);
      if (register && response.status === 409) {
        setErrors({ email: "An account with this email already exists." });
      } else if (response.status === 400) {
        const received: Errors = {};
        const fields: Field[] = ["name", "email", "password", "acceptTermsAndPrivacy"];
        for (const item of messages) {
          const field = fields.find((key) => item.startsWith(key));
          if (field && !received[field]) received[field] = item;
        }
        setErrors(received);
        if (!Object.keys(received).length) setMessage("Check the information you entered and try again.");
      } else if ([401, 403, 423].includes(response.status)) {
        setMessage(messages.join(" ") || "Unable to sign in with this account.");
      } else {
        setMessage("The account service is unavailable. Try again.");
      }
    } catch {
      setMessage("The account service is unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-panel">
      <h1>{registered ? "Account created" : register ? "Create your account" : "Sign in"}</h1>
      {registered ? <p>We emailed you a link to verify your address; you need it before booking. Continue to <Link href={loginPath(returnTo)}>sign in</Link> with your new account.</p> : (
        <form className="auth-form" method="post" onSubmit={submit} noValidate>
          {deactivated && <p className="notice" role="status">Your account was deactivated.</p>}
          {expired && <p className="notice" role="status">Your session has expired. Please log in again.</p>}
          {message && <p className="notice" role="alert">{message}</p>}
          {register && <FieldInput name="name" label="Full name" autoComplete="name" error={errors.name} />}
          <FieldInput name="email" label="Email address" type="email" autoComplete="email" error={errors.email} />
          <FieldInput name="password" label="Password" type="password" autoComplete={register ? "new-password" : "current-password"} error={errors.password} />
          {register && <>
            <label className="consent">
              <input name="acceptTermsAndPrivacy" type="checkbox" required aria-invalid={!!errors.acceptTermsAndPrivacy} aria-describedby={errors.acceptTermsAndPrivacy ? "consent-error" : undefined} />
              <span>I accept the terms and privacy policy.</span>
            </label>
            {errors.acceptTermsAndPrivacy && <span className="field-error" id="consent-error" role="alert">{errors.acceptTermsAndPrivacy}</span>}
          </>}
          <button type="submit" disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
          {!register && <Link href="/forgot-password">Forgot your password?</Link>}
          <Link href={register ? loginPath(returnTo) : returnTo ? `/register?returnTo=${encodeURIComponent(returnTo)}` : "/register"}>{register ? "Already registered? Sign in" : "Create an account"}</Link>
        </form>
      )}
    </div>
  );
}

function FieldInput({ name, label, type = "text", autoComplete, error }: {
  name: Field;
  label: string;
  type?: string;
  autoComplete: string;
  error?: string;
}) {
  return (
    <div className="auth-field">
      <label htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} autoComplete={autoComplete} required aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined} />
      {error && <span className="field-error" id={`${name}-error`} role="alert">{error}</span>}
    </div>
  );
}
