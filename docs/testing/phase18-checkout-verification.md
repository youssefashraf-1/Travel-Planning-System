# Phase 18 checkout, e-ticket, cancellation and refund verification

Tested on 9 December 2026 against local NestJS (port 3100) and a disposable local MongoDB replica set seeded with `seed:reference` and `seed:demo`, never the shared Atlas database. Stripe ran in the team's **GIU sandbox** (test mode) with `stripe listen` forwarding webhooks. Two verified test travelers were used; no real people, cards or credentials appear here.

| Requirement | Check | Observed result |
|---|---|---|
| FLT-22 | Hold page | A Cairo–London round trip on Nile Air NA201/NA202 showed a 10-minute countdown and the server deadline. |
| PAY-02 | Policies | Both legs showed free baggage (1 × 23 kg), extra bags (EGP 750, up to 2) and cancellation tiers (14+ days 100%, 3+ days 50%). Pay stayed unavailable until the checkbox and Accept policies; MongoDB stored `policyAcceptedAt`. |
| PAY-01 | Duplicate protection | Double-clicking Continue to card payment, and refreshing and continuing again, left exactly one Payment (EGP 56,000 for one adult and one child on two legs). |
| PAY-01 | Decline and retry | Card 4000 0000 0000 0002 showed "Your card has been declined" and a Try again button. Stripe sent `payment_intent.payment_failed`; the webhook returned 200 and the payment was Failed while the booking stayed Pending Payment. |
| PAY-01 | Success | Retrying with 4242 4242 4242 4242 confirmed the booking (reference UBXXD5). Stripe showed the PaymentIntent succeeded for 5,600,000 EGP minor units with this booking id in its metadata, and `payment_intent.succeeded` was delivered to the webhook (200). Refreshing kept the confirmation. |
| PAY-01, FLT-22 | Expiry with an open payment | A held booking with an open PaymentIntent had its disposable test deadline moved into the past. Within one sweep it became Expired, its held seat was released, the payment became Cancelled and Stripe showed the PaymentIntent canceled. The page explained that no payment was taken. |
| FLT-23, GEN-01 | Confirmation | The confirmation showed the reference, the "Flight booking confirmed" notification and Download e-ticket. The PDF downloaded for the owner (`application/pdf`, `e-ticket-<reference>.pdf`); another traveler got 404 and a guest 401. |
| FLT-25 | My flight bookings | Upcoming, Past and Cancelled tabs; pending bookings link back to payment; cancelled ones show their reference. Pages of 10 with Previous/Next. |
| FLT-26 | Cancellation | 13 whole days before departure the preview showed 50% (EGP 14,000 of EGP 28,000). A confirmation dialog was required. Both legs were cancelled under one reference and the economy seats were returned. |
| PAY-03 | Refund status | The refund showed Pending, then Refunded after the payment service sent it to Stripe (EGP 14,000). |
| GEN-05 | Phone width | At 375 px the checkout fits without horizontal scrolling. |

Checks: frontend `npm run typecheck` and `npm run build` pass; backend unit tests (238) pass.

**Fixed while testing:** backend notifications said "1400000 EGP minor units"; they now read "14000.00 EGP". Stripe's Link sign-up (phone and name) is switched off so the form asks for card details only.
