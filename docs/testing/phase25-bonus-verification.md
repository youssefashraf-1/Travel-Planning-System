# Phase 25 optional features verification

Tested on 10 December 2026 against local NestJS and a disposable local MongoDB replica set (never the shared Atlas database), with Stripe in test mode (`stripe listen` forwarding webhooks). SMTP was not configured, so emailed links were read from the NestJS console, which is the documented local fallback.

| Bonus | Check | Observed result |
|---|---|---|
| ACC-07 forgot password | `/login` → **Forgot your password?** → traveler 1's email | "If this email belongs to an active account, we sent a reset link…". An unknown email got the same 202 reply. |
| ACC-07 reset link | Opened `/reset-password?token=…` | Mismatched passwords showed "The two passwords do not match."; saving said "Your password was changed and you were signed out everywhere." Reusing the link: 400 "This reset link is invalid, already used or expired." Sign-in with the new password: 200. |
| ACC-02 email verification | Registered `phase25.new@example.test` | `emailVerified: false`; a flight hold answered 403 "Verify your email address before booking…". The account page showed the notice; **Send a new link** said "We sent a new link. Older links no longer work." |
| ACC-02 link | Opened the first link, then the second | First: "This verification link is invalid or has expired." Second: "Your email address is verified. You can now book flights and hotels." The email now links to the frontend page instead of raw API JSON. |
| FLT-28 seats | Booking 9ZY3FA (NA777, adult + infant) | The seat map listed free economy seats; 21C was saved for the adult ("Seat 21C saved.", 99 seats free); the infant showed "infant, no seat". |
| FLT-27 cheaper change | Outbound → 2027-02-03 → NA781 → **See the price difference** | "You get EGP 2,200.00 back to your card." Confirmed: the booking moved to NA781, total EGP 6,600, notification "now uses flight NA781 … 2200.00 EGP is being refunded". |
| FLT-27 dearer change | → 2027-02-05 → NA782 | "The new seats are held. Pay EGP 3,850.00 …". Paid with the Stripe test card 4242…: the booking moved to NA782, total EGP 10,450, the old seat was cleared, notification "now uses flight NA782". |
| ITN-28 PDF | **Download PDF** on the trip | `application/pdf` with route, days, activities, budget entries, transport and totals (EGP 6,472.17 before linking). |
| ITN-27 booking links | Linked NJ6JNF (hotel) | Without a day: "No day of this trip falls on 2026-12-24. Choose a day…". With day 1: listed under the day; accommodation became EGP 5,600 and the total EGP 12,072.17. The public trip page does not show the booking. |
| BLG-13 trip on a post | Post editor → **Attach trip** | The post page showed "Trip from this story: Cairo and Dubai test trip · 4 days". When the trip was made private, guests no longer saw it; it came back when public. |
| BON-02 favourites | New traveler saved Nile View Hotel and traveler 1's trip | Buttons changed to "★ Saved to favourites"; `/favourites` listed both with photo, subtitle and **Remove**; the type tabs filter them. Moderators do not see the button. |
| HTL-26 review replies | Hotel moderator → **Reviews** tab → **Reply** | "Reply published." The public hotel page shows "Hotel reply: Thank you! Breakfast now starts at 6:30." **Edit reply** replaces it. |
| BON-01 analytics | Admin → **Analytics** | Last 30 days: 8 bookings, 5 later cancelled, gross EGP 146,900, refunds EGP 107,000, net EGP 39,900; Nile Air and Nile View Hotel rows; date and type filters. |

Phone width (375 px): the new pages and panels fit. The trip planner was too wide once the booking dropdown was added; grid columns and inline fields now shrink.

Checks:
- Backend lint and prettier pass.
- Unit tests: 238 pass.
- API tests: 24 suites, 323 tests pass (two tests updated for the new verification link).
- Frontend `typecheck` and `build` pass.

**Not claimed:**
- Email for every in-app notification (GEN-01-B).
- Cloud deployment: it needs hosting accounts and must be evaluated on the deployed version.

The team decides which bonuses to claim (manual pause).
