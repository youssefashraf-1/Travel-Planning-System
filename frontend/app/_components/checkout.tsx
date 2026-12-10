"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { money } from "../../lib/money";
import {
  acceptPolicies, ApiError, getPayment, getPolicies, retryPayment, savedPaymentId, startPayment,
  type BookingPolicies, type BookingType, type Payment, type PaymentType,
} from "../../lib/payments";
import { PoliciesPanel } from "./policies-panel";

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
let stripePromise: Promise<Stripe | null> | undefined;
const getStripe = () => (stripePromise ??= publishableKey ? loadStripe(publishableKey) : Promise.resolve(null));

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Outcome = { kind: "confirmed"; payment: Payment } | { kind: "declined"; message: string } | { kind: "expired" } | { kind: "processing" };

/**
 * After Stripe accepts the card, the booking is confirmed only when NestJS
 * has verified the PaymentIntent (webhook or its own check). This asks
 * NestJS for a short while instead of trusting the browser.
 */
async function waitForBackend(paymentId: string): Promise<Outcome> {
  for (let attempt = 0; attempt < 15; attempt++) {
    const payment = await getPayment(paymentId);
    if (payment.status === "succeeded" && payment.bookingStatus === "confirmed") return { kind: "confirmed", payment };
    if (payment.status === "succeeded" && payment.refund) return { kind: "expired" };
    if (payment.status === "failed") return { kind: "declined", message: payment.failureMessage ?? "Your card was declined." };
    if (payment.status === "cancelled") return { kind: "expired" };
    await sleep(1500);
  }
  return { kind: "processing" };
}

function CardForm({ payment, onOutcome }: { payment: Payment; onOutcome: (outcome: Outcome) => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [declined, setDeclined] = useState(false);
  const [ready, setReady] = useState(false);

  async function pay(event: FormEvent) {
    event.preventDefault();
    if (!stripe || !elements || busy) return;
    setBusy(true);
    setError("");
    try {
      // PAY-01: after a decline, reopen the same payment while the hold lasts.
      if (declined) await retryPayment(payment.id);
      const { error: stripeError } = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
        confirmParams: { return_url: window.location.href },
      });
      if (stripeError) {
        if (stripeError.type === "card_error") setDeclined(true);
        setError(stripeError.message ?? "The payment could not be completed.");
        if (stripeError.type !== "card_error" && stripeError.type !== "validation_error") {
          onOutcome(await waitForBackend(payment.id));
        }
        return;
      }
      onOutcome(await waitForBackend(payment.id));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not reach the payment service. Check the booking status.");
    } finally {
      setBusy(false);
    }
  }

  return <form className="card-form" onSubmit={pay} aria-busy={busy}>
    {/* Card only: no Link sign-up, which would ask travelers for extra personal data. */}
    <PaymentElement onReady={() => setReady(true)} options={{ layout: "tabs", wallets: { link: "never", applePay: "never", googlePay: "never" } }} />
    {error && <p className="field-error" role="alert">{error}{declined && " Try again with another card."}</p>}
    <button type="submit" disabled={!stripe || !ready || busy}>
      {busy ? "Processing payment…" : declined ? `Try again · ${money(payment.amountMinorUnits, payment.currency)}` : `Pay ${money(payment.amountMinorUnits, payment.currency)}`}
    </button>
    <p className="muted">Card details go straight to Stripe. Test mode: use 4242 4242 4242 4242 to pay, or 4000 0000 0000 0002 for a decline.</p>
  </form>;
}

/**
 * PAY-01, PAY-02: reusable checkout for a held flight booking or hotel
 * reservation. Shows the provider policies, records explicit acceptance,
 * then takes the card through Stripe Elements for the backend amount.
 */
export function Checkout({ type, bookingId, onDone }: {
  type: BookingType;
  bookingId: string;
  /** Called when the backend confirms, or the hold ends: reload the booking. */
  onDone: () => void;
}) {
  const [policies, setPolicies] = useState<BookingPolicies>();
  const [agreed, setAgreed] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [payment, setPayment] = useState<Payment>();
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState("");
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;
    getPolicies(type, bookingId)
      .then((loaded) => { if (active) setPolicies(loaded); })
      .catch((error) => { if (active) setMessage(error instanceof ApiError ? error.message : "Could not load the booking policies."); });
    return () => { active = false; };
  }, [type, bookingId]);

  const handle = useCallback((outcome: Outcome) => {
    if (outcome.kind === "confirmed" || outcome.kind === "expired") return onDone();
    if (outcome.kind === "processing") setMessage("Stripe is still processing the payment. Check the status in a moment; you will not be charged twice.");
    if (outcome.kind === "declined") setMessage(outcome.message);
  }, [onDone]);

  // Refreshing the page during a payment: ask the backend what happened.
  useEffect(() => {
    const saved = savedPaymentId(type, bookingId);
    if (!saved) return;
    let active = true;
    getPayment(saved).then((found) => {
      if (!active) return;
      if (found.status === "succeeded" || found.status === "cancelled") onDone();
    }).catch(() => undefined);
    return () => { active = false; };
  }, [type, bookingId, onDone]);

  async function accept() {
    setAccepting(true);
    setMessage("");
    try {
      setPolicies(await acceptPolicies(type, bookingId));
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : "Could not record your acceptance.");
      if (error instanceof ApiError && error.status === 409) onDone();
    } finally {
      setAccepting(false);
    }
  }

  async function begin() {
    if (starting) return;
    setStarting(true);
    setMessage("");
    try {
      const started = await startPayment(type, bookingId);
      if (started.status === "succeeded") return onDone();
      setPayment(started);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : "Could not start the payment.");
      if (error instanceof ApiError && error.status === 409) onDone();
    } finally {
      setStarting(false);
    }
  }

  async function checkStatus() {
    if (!payment) return;
    setChecking(true);
    setMessage("");
    try { handle(await waitForBackend(payment.id)); } catch { setMessage("Could not check the payment. Try again."); } finally { setChecking(false); }
  }

  if (!policies) return <p className="notice" role={message ? "alert" : "status"}>{message || "Loading the booking policies…"}</p>;
  const accepted = !!policies.policyAcceptedAt;

  return <section className="checkout" aria-labelledby="checkout-title">
    <h2 id="checkout-title">Checkout</h2>
    <PoliciesPanel policies={policies} />
    {accepted
      ? <p className="notice accepted" role="status">Policies accepted on <time dateTime={policies.policyAcceptedAt}>{new Date(policies.policyAcceptedAt!).toLocaleString()}</time>.</p>
      : <div className="notice">
        <label className="consent">
          <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
          I have read and accept the {type === "flight" ? "baggage and cancellation" : "check-in, check-out and cancellation"} policies above.
        </label>
        <button type="button" onClick={accept} disabled={!agreed || accepting}>{accepting ? "Saving…" : "Accept policies"}</button>
      </div>}
    {message && <p className="notice" role="alert">{message}</p>}
    {accepted && !payment && (publishableKey
      ? <button type="button" onClick={begin} disabled={starting}>{starting ? "Preparing secure payment…" : `Continue to card payment · ${money(policies.totalMinorUnits, policies.currency)}`}</button>
      : <p className="notice" role="alert">Card payments are not configured. Set NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY in frontend/.env.local.</p>)}
    {payment?.clientSecret && <div className="notice">
      <h3>Card payment</h3>
      <p>Amount: <strong>{money(payment.amountMinorUnits, payment.currency)}</strong>, charged in {payment.currency}.</p>
      <Elements stripe={getStripe()} options={{ clientSecret: payment.clientSecret, appearance: { theme: "stripe", variables: { colorPrimary: "#1264e8" } } }}>
        <CardForm payment={payment} onOutcome={handle} />
      </Elements>
      <button type="button" className="link-button" onClick={checkStatus} disabled={checking}>{checking ? "Checking…" : "Check payment status"}</button>
    </div>}
  </section>;
}

/**
 * FLT-27 (optional): pays an amount that needs no policy step, such as the
 * fare difference of a flight change, with the same Stripe card form.
 */
export function PayDifference({ type, id, onDone }: { type: PaymentType; id: string; onDone: () => void }) {
  const [payment, setPayment] = useState<Payment>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const handle = useCallback((outcome: Outcome) => {
    if (outcome.kind === "confirmed" || outcome.kind === "expired") return onDone();
    if (outcome.kind === "processing") setMessage("Stripe is still processing the payment. Check again in a moment; you will not be charged twice.");
    if (outcome.kind === "declined") setMessage(outcome.message);
  }, [onDone]);
  async function start() {
    setBusy(true);
    setMessage("");
    try {
      const started = await startPayment(type, id);
      if (started.status === "succeeded") return onDone();
      setPayment(started);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : "Could not start the payment.");
    } finally {
      setBusy(false);
    }
  }
  if (!publishableKey) return <p className="notice" role="alert">Card payments are not set up on this site.</p>;
  return <div className="notice">
    {!payment?.clientSecret && <button type="button" onClick={start} disabled={busy}>{busy ? "Starting…" : "Pay the difference"}</button>}
    {message && <p className="field-error" role="alert">{message}</p>}
    {payment?.clientSecret && <Elements stripe={getStripe()} options={{ clientSecret: payment.clientSecret, appearance: { theme: "stripe", variables: { colorPrimary: "#1264e8" } } }}>
      <CardForm payment={payment} onOutcome={handle} />
    </Elements>}
  </div>;
}
