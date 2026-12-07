# Atlas frontend

Run NestJS first on port 3000 with the setup in the repository README. Then run these commands from this directory.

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
| Home and flight results | Dynamic server rendering today | Home shows current reference data. Search reads current availability and prices from NestJS. |
| Public posts, author pages and public itineraries | Static or revalidated server rendering when safe | Public pages can be cached. Invalidate on edit, visibility change or moderation. Keep pages dynamic until invalidation is reliable. |
| Public search and hotel/flight availability | Dynamic server rendering | Filters, dates and availability change with each request. |
| Profiles, private trips, bookings, checkout and role dashboards | Dynamic server rendering with server-side session checks | Each request needs current, user-specific data. Never put it in a shared cache. |
| Dialogs, editors, payment controls and other interactive UI | Client components inside server-rendered pages | Keep browser state and event handlers local. NestJS validates and persists consequential changes. |

The browser receives rendered public data. Private account requests use the same-origin authentication flow below.

## Authentication

Open `/register` to create a traveler, then sign in at `/login`. Role homes are under `/account/traveler`, `/account/admin`, `/account/airline` and `/account/hotel`. These homes show the current account and sign-out action.

Next.js forwards the authentication routes under `/api/auth` and the signed-in profile route `/api/users/me` to NestJS. The browser uses same-origin requests and NestJS sets both cookies as HttpOnly, Secure and SameSite=Strict. Use `http://localhost:3001` for local browser testing and HTTPS when deployed. The frontend requests a session renewal when the access cookie expires and displays the sign-in page when NestJS rejects the session. It uses no polling, so leaving the page open does not extend the inactivity limit.

The account home supports profile updates, password changes and deactivation. A temporary-password account sees the password-change form first. NestJS blocks deactivation while confirmed bookings are still upcoming.

Guest actions use allowlisted local destinations. The sign-in and registration flow preserves booking and review selections and the post action. The protected handoff page restores that intent. The flight action opens passenger and baggage entry. The hotel, review and post forms will attach to their destinations in their respective phases.

## Flight booking review

Select one or both flights and continue as a traveler. Search passenger counts and preferred cabin prefill the form. Enter the passenger details and extra bag weights, then select Review booking. The authenticated NestJS quote calculates prices and seats for each leg and returns masked document numbers for display. The passenger form keeps its draft in memory while you review or edit it. Requesting a quote does not hold seats. Continue to payment creates one ten-minute hold for all selected flight legs. The private booking URL shows the server deadline and current status after refresh. An expired or unavailable cabin requires a fresh search. Use a MongoDB replica set for transactional holds and a verified traveler account.
