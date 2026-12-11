# Atlas frontend

Run NestJS first on port 3000 with the setup in the [repository README](../README.md#running-the-website). Then run these commands from this directory.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3001. Keep the existing `.env.local` if you already configured it.

`BACKEND_URL` is the server-only NestJS origin. It defaults to `http://127.0.0.1:3000`. MongoDB, JWT, Stripe secrets and exchange-rate credentials belong in the backend environment. Do not add them to frontend files or expose them with `NEXT_PUBLIC_`.

Home shows real airport codes from NestJS. Flights searches one-way or round-trip using official airport choices and local travel dates. Set adult, child and infant counts and an optional cabin class. Filter by an inclusive fare range in EGP per adult or child for each leg. Sort by price, duration or departure time. Open a result to see current cabin fares, baggage and cancellation terms. For a round trip, choose an outbound flight before selecting a return that departs after arrival. Run the backend demo seeder for future test flights. Use `npm run build` and `npm run typecheck` to verify the frontend.

## Rendering plan

| Page family | Rendering | Reason |
|---|---|---|
| Home, flight and hotel search, hotel details | Dynamic server rendering (`cache: "no-store"` reads from NestJS) | Availability, seats and prices change with every request, so search results are always fresh. |
| Published blog post (`/community/posts/[id]`) | ISR: built on first visit, cached and refreshed every 60 seconds, with page title, description and Open Graph image | Every reader sees the same published post, so it is served from cache. Edits, deletes, image changes and admin hide/delete made through the site clear the cached copy at once (`app/_actions/revalidate-post.ts`). Likes and comments are client components that read fresh counts in the browser. A backend outage is never cached: readers keep the last good copy or see a retry message. |
| Author pages, community feed and shared trips | Dynamic server rendering, with page titles and descriptions | These pages take query parameters (pagination, display currency), and making a trip private or hiding an author's content must disappear at once, so they are rendered per request. Hidden or private items answer 404 and are marked `noindex`. |
| Account homes, bookings, checkout, trip planner, post editor, favourites, notifications, moderator and admin dashboards | Server-rendered shell; the data is loaded in the browser through the same-origin `/api` routes with the HttpOnly session cookie | The data belongs to one user. It is never rendered on the server or cached: NestJS answers signed-in requests with `Cache-Control: private, no-store`, and each page checks the role and sends other users home or to sign in. |
| Dialogs, editors, seat maps, payment controls | Client components | Browser state and event handlers stay local. NestJS validates and saves every change. |

The browser receives rendered public data. Private account requests use the same-origin authentication flow below.

## Authentication

Open `/register` to create a traveler, then sign in at `/login`. Role homes are under `/account/traveler`, `/account/admin`, `/account/airline` and `/account/hotel`. These homes show the current account and sign-out action.

Next.js forwards the authentication routes under `/api/auth` and the signed-in profile route `/api/users/me` to NestJS. The browser uses same-origin requests and NestJS sets both cookies as HttpOnly, Secure and SameSite=Strict. On plain `http://localhost` only, the Secure flag is left out, because Safari refuses Secure cookies there and sign-in would not stick; every HTTPS or real host still gets Secure. Use `http://localhost:3001` for local browser testing and HTTPS when deployed. The frontend requests a session renewal when the access cookie expires and displays the sign-in page when NestJS rejects the session. It uses no polling, so leaving the page open does not extend the inactivity limit.

The account home supports profile updates, password changes and deactivation. A temporary-password account sees the password-change form first. NestJS blocks deactivation while confirmed bookings are still upcoming.

Guest actions use allowlisted local destinations. The sign-in and registration flow preserves booking and review selections and the post action. The protected handoff page restores that intent. The flight action opens passenger and baggage entry. The hotel, review and post forms attach to their destinations after sign-in.

## Flight booking review

Select one or both flights and continue as a traveler. Search passenger counts and preferred cabin prefill the form. Enter the passenger details and extra bag weights, then select Review booking. The authenticated NestJS quote calculates prices and seats for each leg and returns masked document numbers for display. The passenger form keeps its draft in memory while you review or edit it. Requesting a quote does not hold seats. Continue to payment creates one ten-minute hold for all selected flight legs. The private booking URL shows the server deadline and current status after refresh. An expired or unavailable cabin requires a fresh search. Use a MongoDB replica set for transactional holds and a verified traveler account.

## Checkout and payments (Phase 18)

Add the Stripe **publishable** test key of the team sandbox to `.env.local` as `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (Dashboard → Developers → API keys). The secret key and webhook secret stay in the backend `.env`. Restart `npm run dev` after changing it.

A held booking at `/flight-bookings/<id>` is also its checkout: review the policies, accept them, then pay with Stripe Elements. NestJS sets the amount (EGP) and confirms the booking only after Stripe confirms the PaymentIntent, by webhook or by its own check. A refresh or double click resumes the same payment. Test cards: `4242 4242 4242 4242` pays, `4000 0000 0000 0002` is declined; any future expiry and any CVC.

For webhooks, run the Stripe CLI signed in to the same sandbox:

```sh
stripe listen --events payment_intent.succeeded,payment_intent.payment_failed,payment_intent.canceled,payment_intent.processing,refund.created,refund.updated,refund.failed --forward-to localhost:3000/api/payments/webhook
```

Put the `whsec_…` secret it prints in the backend `.env` as `STRIPE_WEBHOOK_SECRET` and restart NestJS. After payment the same page shows the reference, notification and e-ticket, the booking details, cancellation with a refund preview and the refund status. `/bookings/flights` lists bookings as Upcoming, Past and Cancelled.

The checkout component (`app/_components/checkout.tsx`) takes `type="hotel"` for hotel reservations.

## Hotels (Phase 19)

`/hotels` searches by official city or country (from `/api/countries` and `/api/cities`), dates in the hotel's calendar, guests and rooms (default 1), with nightly price, minimum rating and sort. `/hotels/<id>` shows the profile, policies, rating, reviews and, with dates, the rooms free for the whole stay. Choosing rooms opens `/continue/book-hotel`, which survives sign-in. Travelers pick rooms, adults and children per room; all rooms are held together for 10 minutes or none are. `/hotel-bookings/<id>` reuses the checkout, then shows the reservation, cancellation and refund, and after check-out the review form (rate 1–5, optional text up to 1,000 characters, edit or delete). `/bookings/hotels` lists reservations as Upcoming, Past and Cancelled.

## Trips (Phase 20)

`/trips` lists the traveler's itineraries and creates new ones (private by default). `/trips/<id>` is the planner: details and visibility, a route of city groups with hotel-search links (check-in on the group's first day, check-out the day after its last) and a flight search from a chosen airport to the first city on the trip's dates, day cards with notes, activities (with JPG/PNG images), daily budgets and intercity transport, and budget totals in any supported currency using the backend's daily FXRatesAPI rates. `/explore` searches public trips by title, country, city and length; `/explore/<id>` is the read-only public page with Clone. Public pages render on each request so visibility changes apply at once.

## Community (Phase 21)

`/community` is the public feed (newest first) with keyword search (title, tag or author; most liked and discussed first) and tag filters. `/community/posts/<id>` shows a published post with likes, chronological comments and report buttons. `/community/new` and `/community/edit/<id>` write posts (Draft or Published, up to five tags of 30 characters, up to five images after the first save); `/community/mine` lists the author's posts including drafts. `/authors/<id>` shows an author's published posts and public trips. Reports can be sent once per post, comment, hotel review or public trip.

## Moderator dashboards (Phase 22)

Airline and hotel moderators open their dashboard from their account home. `/manage/airline` edits the airline profile, logo, extra-baggage pricing and cancellation tiers, lists flights by status and creates flights with official airports and local times. `/manage/airline/flights/<id>` edits the schedule (airports lock once seats are booked), cabins and capacity (never below booked or held seats), lists bookings with passenger names, exports the passenger CSV and cancels the flight. `/manage/hotel` has tabs for the profile, photos and policies; rooms with bookable and blocked date ranges, deactivation and deletion; the room calendar by date; and reservations. NestJS checks every request against the moderator's assigned provider.

## Administration and notifications (Phase 23)

Administrators open `/admin` from their account home. The tabs are: **Accounts** (paged directory with name/email search and role and status filters; create airline or hotel moderators with a temporary password and exactly one provider; suspend, reactivate and reset passwords), **Airlines and hotels** (create providers; deactivate and reactivate them), **Bookings** (read-only flight and hotel bookings filtered by type, status and travel dates), **Reports and content** (the open reports queue with dismiss, hide and delete, plus direct moderation of any post, comment, review or itinerary by link or id) and **Audit log**. Other roles are sent to their own home. `/notifications` lists the signed-in user's notifications with an unread filter, mark as read and mark all as read; the header shows the unread count.

## Optional features (Phase 25)

- **Password reset:** `/reset-password` opens the emailed link; `/forgot-password` asks for a link. Without SMTP the link is printed in the NestJS console. Registration needs no email verification: any address can sign in and book at once.
- **Flight bookings:** the booking page lets travelers choose seats per passenger and flight, and change a flight to another date on the same route and cabin (refund for a cheaper flight, card payment within 10 minutes for a dearer one).
- **Trips:** link confirmed bookings to a day (they count in the budget) and **Download PDF**.
- **Posts:** attach one of your public trips from the post editor.
- **Favourites:** save hotels and other travelers' public trips; see them at `/favourites`.
- **Hotel moderators:** reply to reviews in the dashboard's **Reviews** tab.
- **Administrators:** the **Analytics** tab shows bookings and revenue per airline and hotel for a date range.
