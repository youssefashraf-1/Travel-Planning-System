"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { authRequest, errorMessages } from "../../lib/auth";

/** ACC-02 (optional): opens the emailed link and confirms the address. */
export function VerifyEmail({ token }: { token: string }) {
  const [state, setState] = useState<{ done: boolean; text: string }>();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!token) return setState({ done: false, text: "This link is incomplete. Open the newest link from your email." });
    authRequest(`verify-email?token=${encodeURIComponent(token)}`).then(async (response) => {
      if (response.ok) return setState({ done: true, text: "Your email address is verified. You can now book flights and hotels." });
      const messages = await errorMessages(response);
      setState({ done: false, text: messages.join(" ") || "This link is invalid, already used or expired." });
    }).catch(() => setState({ done: false, text: "The account service is unavailable. Try again." }));
  }, [token]);

  return <section className="auth-panel">
    <h1>Verify your email</h1>
    {!state ? <p role="status">Checking your link…</p> : <>
      <p className="notice" role={state.done ? "status" : "alert"}>{state.text}</p>
      {state.done
        ? <p><Link className="booking-link" href="/account/traveler">Go to my account</Link></p>
        : <p>Sign in and use <strong>Send a new link</strong> on your account page to get a fresh link.</p>}
    </>}
  </section>;
}
