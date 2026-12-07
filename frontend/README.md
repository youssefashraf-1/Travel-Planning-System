# Atlas frontend

Run NestJS first on port 3000 with the setup in the repository README. Then run these commands from this directory.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open http://localhost:3001. Keep the existing `.env.local` if you already configured it.

`BACKEND_URL` is the server-only NestJS origin. It defaults to `http://127.0.0.1:3000`. MongoDB, JWT, Stripe secrets and exchange-rate credentials belong in the backend environment. Do not add them to frontend files or expose them with `NEXT_PUBLIC_`.

Home shows real airport codes from NestJS. Flights currently searches one-way for one adult and shows the first page sorted by price. The search accepts three-letter airport codes and a departure date. Run the backend demo seeder for future test flights. Use `npm run build` and `npm run typecheck` to verify the frontend.

## Rendering plan

| Page family | Rendering | Reason |
|---|---|---|
| Home and flight results | Dynamic server rendering today | Home shows current reference data. Search reads current availability and prices from NestJS. |
| Public posts, author pages and public itineraries | Static or revalidated server rendering when safe | Public pages can be cached. Invalidate on edit, visibility change or moderation. Keep pages dynamic until invalidation is reliable. |
| Public search and hotel/flight availability | Dynamic server rendering | Filters, dates and availability change with each request. |
| Profiles, private trips, bookings, checkout and role dashboards | Dynamic server rendering with server-side session checks | Each request needs current, user-specific data. Never put it in a shared cache. |
| Dialogs, editors, payment controls and other interactive UI | Client components inside server-rendered pages | Keep browser state and event handlers local. NestJS validates and persists consequential changes. |

The browser receives rendered public data. Future private requests will need the authentication flow from Phase 15.
