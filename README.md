# Travel Planning and Booking Platform

GIU Software Project I (Winter 2026). A travel platform with flight and hotel booking, Stripe payments, itineraries with budgets, and a community blog.

| Milestone                       | Scope                                                                    | Deadline    |
| ------------------------------- | ------------------------------------------------------------------------ | ----------- |
| 1: Backend and API              | NestJS backend, MongoDB Atlas, Swagger documentation                     | 20 Nov 2026 |
| **2: Frontend and integration** | Next.js frontend in `frontend/`, connected to the backend (this release) | 11 Dec 2026 |

The official requirements workbook (IDs such as `FLT-22`) is the source of truth. Swagger summaries name the requirement each endpoint covers.

## Contents

1. [Stack and structure](#stack-and-structure)
2. [Setup](#setup)
3. [Environment variables](#environment-variables)
4. [Seeding the database](#seeding-the-database)
5. [Running and using Swagger](#running-and-using-swagger)
6. [Running the website](#running-the-website)
7. [Stripe in test mode](#stripe-in-test-mode)
8. [Demonstration walkthrough](#demonstration-walkthrough)
9. [API overview](#api-overview)
10. [API conventions](#api-conventions)
11. [Testing](#testing)
12. [Security](#security)
13. [Team workflow](#team-workflow)
14. [Further documentation](#further-documentation)

## Stack and structure

- **Next.js 16 + React 19** (App Router, plain CSS) for the website in `frontend/`, with **Stripe Elements** for card entry. The browser talks only to the Next.js origin, which forwards an allowlist of `/api` routes to NestJS, so the login cookies stay same-origin.
- **NestJS 12 + TypeScript** for modules, controllers, services, DTO validation (class-validator) and Swagger (`@nestjs/swagger`).
- **MongoDB Atlas + Mongoose 9**: one shared team database. Bookings and inventory use **transactions**, so the database must be a replica set; Atlas always is.
- **Stripe** (test mode) for payments and refunds. **FXRatesAPI** for itinerary currency conversion.
- **Auth:** JWT access and refresh tokens in **HttpOnly cookies** only, never in response bodies or JavaScript storage (ACC-19).

```text
Travel-Planning-System/
├── backend/
│   ├── src/
│   │   ├── main.ts, app/            # bootstrap, root module, global validation, Swagger
│   │   ├── auth/, users/, admin/    # accounts, sessions, roles, admin tools (ACC-*)
│   │   ├── airlines/, airports/, flights/, flight-bookings/        # FLT-*
│   │   ├── hotels/, hotel-bookings/, reviews/                      # HTL-*
│   │   ├── payments/                # Stripe payments, policies, refunds (PAY-*)
│   │   ├── itineraries/, exchange-rates/                           # ITN-*
│   │   ├── blog/, reports/, notifications/, audit-logs/            # BLG-*, GEN-*
│   │   ├── reference-data/          # seeded countries, cities, airports, currencies, demo data
│   │   └── common/                  # pagination, currency, validation, image uploads
│   ├── test/                        # end-to-end tests (real HTTP + MongoDB)
│   └── .env.example                 # every setting, without secrets
├── docs/                            # data model, authorization and per-phase notes
├── frontend/
│   ├── app/                         # pages (App Router): search, bookings, trips, community,
│   │                                # moderator dashboards (manage/), admin/, notifications/
│   ├── lib/                         # API helpers, money and date formatting, types
│   ├── next.config.mjs              # the /api routes forwarded to NestJS
│   └── .env.example                 # BACKEND_URL and the Stripe publishable key
└── AI_PROMPTS.txt                   # AI assistance log
```

Each feature folder keeps its module, controllers, services, DTOs, schemas and unit tests together.

## Setup

**Requirements:**

- Node.js 22 or newer (developed on Node 24) and npm. Next.js 16 needs Node 20.9 or newer.
- Access to the team's MongoDB Atlas database.
- A Stripe account in test mode (a "sandbox").
- Docker, only for running the end-to-end tests.
- The [Stripe CLI](https://docs.stripe.com/stripe-cli), only to forward payment webhooks locally (optional).

```bash
cd backend
npm ci
cp .env.example .env
```

Fill in `backend/.env` as described below, seed the database once, then start the server. The website setup is in [Running the website](#running-the-website).

## Environment variables

All settings live in `backend/.env`, which Git ignores. `backend/.env.example` lists them with blank or local example values.

| Variable                                                        | Required         | Purpose                                                                                                                                                                                                                         |
| --------------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                                                   | yes              | The team's shared **MongoDB Atlas** connection string, from the team leader. Never commit it.                                                                                                                                   |
| `JWT_ACCESS_SECRET`                                             | yes              | Random secret of at least 32 characters for signing tokens, for example from `openssl rand -base64 48`.                                                                                                                         |
| `PORT`                                                          | no               | Defaults to `3000`.                                                                                                                                                                                                             |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`                   | for `seed:admin` | The administrator created by seeding (ACC-18). The password needs 8+ characters with a letter and a digit.                                                                                                                      |
| `STRIPE_SECRET_KEY`                                             | for payments     | Stripe **test** secret key (`sk_test_…`) from <https://dashboard.stripe.com/test/apikeys>. Never use a live key.                                                                                                                |
| `STRIPE_WEBHOOK_SECRET`                                         | optional         | `whsec_…` for `POST /api/payments/webhook`. Locally, `stripe listen --forward-to localhost:3000/api/payments/webhook` prints one. Without it, payments are still verified by asking Stripe (`GET /api/payments/:id`).           |
| `FXRATES_API_KEY`                                               | optional         | FXRatesAPI works without a key. Rates are fetched through the backend at most once a day and cached.                                                                                                                            |
| `FXRATES_API_URL`                                               | optional         | Overrides the FXRatesAPI address. Only for showing the fallback to cached rates during the evaluation (FXF): set an invalid URL, then remove it. |
| `UPLOADS_DIR`                                                   | optional         | Where uploaded images are stored (default `backend/uploads`, ignored by Git). They are served at `/uploads/...`.                                                                                                                |
| `MONGODB_TEST_URI`                                              | for e2e tests    | A **disposable local** database whose name contains `test`. The tests refuse to run otherwise.                                                                                                                                  |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | optional         | Sends password-reset emails (bonus ACC-07). Use a test inbox such as [Ethereal](https://ethereal.email) in development. Without `SMTP_HOST`, emails and their links are printed in the server console. |
| `FRONTEND_URL`                                                  | optional         | The website address used in emailed links (`/reset-password`). Defaults to `http://localhost:3001`. (`API_PUBLIC_URL` is no longer used for links.)                                                            |
| `OBSERVE_APP_KEY`, `OBSERVE_APP_SECRET`                         | optional         | NestJS Observe monitoring.                                                                                                                                                                                                      |

## Seeding the database

Run these from `backend/`. Each one is safe to run again.

```bash
npm run seed:reference   # official countries, cities, airports, attractions and currencies (GEN-12)
npm run seed:admin       # the administrator from ADMIN_* in .env (ACC-18); there is no admin sign-up
npm run seed:demo        # optional: 2 airlines, 30 flights (2–6 weeks ahead) and 3 hotels with rooms
```

- **`seed:reference`** loads the official reference datasets with their original identifiers, which the final evaluation uses.
- **`seed:demo`** creates no user accounts. Create airline and hotel moderators as the admin (website **Admin → Accounts**, or Swagger). Re-run it before a demo so flights stay in the future.

### Final evaluation data

The Seed List from the evaluation student pack has its own scripts. They create every account, flight, hotel, booking (paid with real Stripe test payments), itinerary, post and report through the API, with dates relative to the evaluation date D:

```bash
npm run seed:evaluation -- --date 2026-12-20   # seed every Seed List row for D (about a minute)
npm run evaluation:reapply                     # right before the slot: U4 lock, F5 hold, U2 inactive session
npm run evaluation:check                       # the "Ready?" column: every Seed ID with ✓ or ✗
npm run evaluation:reset                       # afterwards: remove the evaluation data (add -- --date D to seed again)
```

The accounts and passwords for the evaluator are written to `backend/evaluation/accounts.local.md`, which Git ignores. See [backend/evaluation/README.md](backend/evaluation/README.md) for what each row contains, the Luxor note and the checklist for the day.

## Running and using Swagger

```bash
npm run start:dev        # watch mode
npm run build && npm run start:prod
```

- **API:** `http://localhost:3000/api/...`
- **Swagger UI:** <http://localhost:3000/api/docs>; the raw OpenAPI file is at `/api/docs-json`.

**Logging in through Swagger:**

1. Call `POST /api/auth/login`. The browser stores the HttpOnly cookies, and every later "Try it out" call sends them automatically, so no token needs pasting.
2. Call `POST /api/auth/logout` to switch user.
3. Accounts created by an admin (moderators, and password resets) must call `PATCH /api/auth/change-password` first. Until then, other routes return 403.

## Running the website

**Quick start in VS Code:** open the project folder, then **Terminal → Run Task…** (or `Cmd/Ctrl+Shift+B`) and choose **Run whole project**. It starts NestJS on port 3000 and Next.js on port 3001 side by side. The same menu has **Install dependencies** and **Seed database**. Both `.env` files must be filled in first.


Start NestJS first (above), then in a second terminal:

```bash
cd frontend
npm ci
cp .env.example .env.local   # then fill in the two values below
npm run dev                  # http://localhost:3001
```

| `frontend/.env.local`                | Purpose                                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| `BACKEND_URL`                        | Server-only NestJS origin, default `http://127.0.0.1:3000`. Change it if NestJS runs on another port.                          |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | The Stripe **publishable** test key (`pk_test_…`). Never the secret key: every `NEXT_PUBLIC_` value is visible in the browser. |

For a production build: `npm run build && npm run start` (also port 3001). Open the site at `http://localhost:3001`, not `127.0.0.1`, so the login cookies match. How each kind of page is rendered, and why, is in the [frontend README](frontend/README.md#rendering-plan).

**Roles:** visitors register as travelers. The seeded admin signs in at `/login` and creates airline and hotel moderators in **Admin → Accounts**; a moderator changes the temporary password on first sign-in and then opens their dashboard from **My account**.

## Stripe in test mode

1. In the Stripe dashboard, switch to test mode (a sandbox) and copy the **secret** key into `backend/.env` (`STRIPE_SECRET_KEY`) and the **publishable** key into `frontend/.env.local`.
2. Optional, for instant confirmations and refund updates: forward webhooks to NestJS and copy the printed `whsec_…` into `STRIPE_WEBHOOK_SECRET`, then restart NestJS:

   ```bash
   stripe login
   stripe listen --events payment_intent.succeeded,payment_intent.payment_failed,payment_intent.canceled,payment_intent.processing,refund.created,refund.updated,refund.failed --forward-to localhost:3000/api/payments/webhook
   ```

   Without webhooks, NestJS still confirms a payment by asking Stripe when the checkout page checks its status.

3. Test cards: `4242 4242 4242 4242` pays, `4000 0000 0000 0002` is declined; any future expiry and any CVC. No real money moves.

**Exchange rates:** itinerary budgets convert currencies with FXRatesAPI through the backend, cached once a day with a stored fallback. No key is needed (`FXRATES_API_KEY` is optional).

## Demonstration walkthrough

**On the website** (`http://localhost:3001`), with the reference data, admin and demo data seeded:

1. **Guest:** search flights CAI → DXB on a demo date and hotels in Cairo; open a hotel, a shared trip under **Explore trips** and a post under **Community**.
2. **Admin:** sign in, open **Admin → Accounts** and create a hotel moderator for _Nile View Hotel_ and an airline moderator for _Nile Air_.
3. **Traveler:** register with any email address, even a made-up one such as `demo@example.com`, and sign in. No email verification is needed.
   1. Book a flight: choose passengers and bags, review, hold the seats (10 minutes), accept the policies and pay with `4242 4242 4242 4242`. The booking page shows the reference, the e-ticket, seat selection and the flight-change panel.
   2. Cancel it from the booking page and watch the refund status; check **Notifications**.
   3. Book a hotel stay the same way; after a completed stay, write a review.
   4. Plan a trip under **My trips**: days, activities with images, budgets and transport; link a booking; make it public; download the PDF.
   5. Write a post in **Community**, attach the trip, like and comment from a second account and report it.
4. **Hotel moderator:** change the temporary password, then use the dashboard tabs (profile and photos, rooms and availability, room calendar, reservations, reviews and replies).
5. **Airline moderator:** edit the airline, create a flight with cabins, view bookings, export the passenger CSV, and cancel a flight (every booking is refunded and notified).
6. **Admin moderation:** **Reports and content** (hide the reported post), **Airlines and hotels** (deactivate and reactivate a hotel), **Bookings**, **Audit log** and **Analytics**.

**Through Swagger** (`/api/docs`), the same flows use these calls:

1. **Admin** (`POST /api/auth/login` with the seeded admin):
   1. `GET /api/admin/accounts`.
   2. Create a hotel moderator for _Nile View Hotel_ with `POST /api/admin/moderators` (hotel ids are in `GET /api/hotels/search` results).
   3. Optionally create an airline moderator for _Nile Air_.
2. **Traveler:**
   1. `POST /api/auth/register`, then log in.
   2. `GET /api/flights/search`: departure airport CAI and arrival DXB on a demo date. Airport ids come from `GET /api/airports`.
   3. `POST /api/flight-bookings` shows the price summary.
   4. `POST /api/flight-bookings/hold` reserves the seats for 10 minutes.
   5. `GET /api/bookings/flight/{id}/policies`, then `POST …/accept-policies` with `{ "accept": true }`.
   6. `POST /api/payments` with `{ "bookingType": "flight", "bookingId": "…", "testPaymentMethod": "pm_card_visa" }`. The booking is confirmed with a reference; `pm_card_chargeDeclined` shows a decline, and `POST /api/payments/{id}/retry` retries.
   7. `GET /api/flight-bookings/{id}/e-ticket` downloads the PDF. `POST /api/flight-bookings/{id}/cancel` with `{ "confirm": true }` sends the refund through Stripe; `GET /api/refunds/{id}` shows its status.
   8. Hotels: `GET /api/hotels/search?cityId=cairo&checkInDate=…&checkOutDate=…&guests=2`, then `POST /api/hotel-bookings`, accept the policies and pay the same way.
   9. Itineraries: `POST /api/itineraries`, add days, activities and budgets, then `GET /api/itineraries/{id}/budget-summary?currency=USD`. Set it public and search `GET /api/itineraries/public/search`.
   10. Blog: `POST /api/posts`, `POST /api/posts/{id}/like`, `POST /api/posts/{id}/comments`, `GET /api/tags/{tag}/posts`, `POST /api/reports`.
   11. `GET /api/notifications` shows the booking, refund and moderation notifications.
3. **Moderators:**
   - Hotel: `PATCH /api/auth/change-password`, then `GET /api/hotels/{id}/availability` and `GET /api/hotels/{id}/reservations`.
   - Airline: `GET /api/flights/{id}/bookings` and the CSV export.
4. **Admin moderation:**
   - `GET /api/admin/reports`, then `PATCH /api/admin/reports/{id}` with `{ "action": "hide", "confirm": true }`.
   - `PATCH /api/admin/providers/hotel/{id}/deactivate`, `GET /api/admin/bookings` and `GET /api/admin/audit-logs`.

## API overview

All paths start with `/api`. Swagger groups them by tag, with request and response schemas and every status code.

| Area                         | Main endpoints                                                                                                                                                                                                                                                                                                          | Requirements                   |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Accounts                     | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh`; `GET /auth/me`; `PATCH /auth/change-password`; `GET/PATCH/DELETE /users/me`                                                                                                                                                                      | ACC-01–ACC-12, ACC-19          |
| Administration               | `POST /admin/moderators`; `GET /admin/accounts`; `PATCH /admin/accounts/:id/suspend\|reactivate`; `POST /admin/users/:id/reset-password`; `GET /admin/providers/:type`, `PATCH /admin/providers/:type/:id/deactivate\|reactivate`; `GET /admin/bookings`; `GET /admin/audit-logs`                                       | ACC-07a, ACC-13–ACC-18, GEN-07 |
| Airlines and flights         | `POST/GET/PATCH /airlines/:id`, `PUT /airlines/:id/baggage-policy\|cancellation-policy`; `GET /airports`; `POST /flights`, `GET /flights/search`, `GET/PATCH /flights/:id`, `POST /flights/:id/cancel\|cabins`, `PATCH /flights/:id/cabins/:cabinId`, `GET /flights/:id/bookings`, `GET /flights/:id/passengers/export` | FLT-01–FLT-17, FLT-29, FLT-30  |
| Flight booking               | `POST /flight-bookings`, `POST /flight-bookings/hold`, `GET /flight-bookings`, `GET /flight-bookings/:id`, `POST /flight-bookings/:id/cancel`, `GET /flight-bookings/:id/e-ticket`                                                                                                                                      | FLT-19–FLT-26                  |
| Hotels                       | `POST /hotels`, `GET /hotels/search`, `GET/PATCH /hotels/:id`, `PUT /hotels/:id/policies`, rooms (`/hotels/:id/rooms…`), availability, `GET /hotels/:id/availability\|reservations`                                                                                                                                     | HTL-01–HTL-15, HTL-22          |
| Hotel booking and reviews    | `POST/GET /hotel-bookings`, `GET /hotel-bookings/:id`, `POST /hotel-bookings/:id/cancel\|review`; `PATCH/DELETE /reviews/:id`; `GET /hotels/:id/reviews`                                                                                                                                                                | HTL-16–HTL-24                  |
| Payments                     | `GET /bookings/:type/:id/policies`, `POST /bookings/:type/:id/accept-policies`; `POST /payments`, `POST /payments/:id/retry`, `GET /payments/:id`, `POST /payments/webhook`; `GET /refunds/:id`                                                                                                                         | PAY-01–PAY-04                  |
| Itineraries                  | `/itineraries` CRUD, days (`/days`, `/days/reorder`), activities (+ images), budgets, transport costs, `/budget-summary`, `/public/search`, `/public/:id`, `/clone`, `/hotels`, `/flights`                                                                                                                              | ITN-01–ITN-26                  |
| Blog                         | `POST/GET /posts`, `GET /posts/search\|mine`, `GET/PATCH/DELETE /posts/:id`, `/posts/:id/images`, `/posts/:id/comments`, `PATCH/DELETE /comments/:id`, `POST/DELETE /posts/:id/like`, `GET /tags/:tag/posts`, `GET /authors/:id`                                                                                        | BLG-01–BLG-12                  |
| Moderation and notifications | `POST /reports`; `GET /admin/reports`, `PATCH /admin/reports/:id`; `PATCH /admin/content/:type/:id/hide`, `DELETE /admin/content/:type/:id`; `GET /notifications`, `/notifications/unread-count`, `PATCH /notifications/:id/read\|read-all`                                                                             | GEN-01, GEN-07–GEN-10          |

**Bonus features:** password reset, hotel replies to reviews, itineraries on blog posts, bookings linked to itinerary days, itinerary PDF export, admin analytics, favourites, changing a booked flight (paying or refunding the fare difference) and seat selection. They are listed in [bonus features](docs/requirements/bonus-features.md), and their Swagger summaries end with "(optional)".

**No email verification:** registration does not send a verification email, and new travelers can sign in and book immediately with any email address. Email verification (ACC-02) is an optional bonus in the workbook, so it was removed to keep demos simple.

The blog was first built under `/api/blog/...`. Those addresses still work, but the paths above are the documented ones.

## API conventions

- **Errors:** `{ "statusCode", "message", "error" }`. Validation errors (400) list each field problem in `message`.
  - 401: not logged in or session expired.
  - 403: wrong role, not your provider, or a password change is required.
  - 404: not found, or someone else's private record.
  - 409: conflict with the current state, such as no seats left, a duplicate, or the wrong booking status.
  - 402: a declined card.
- **Pagination (GEN-05):** lists take `?page=` (from 1) and return `{ items, page, pageSize: 10, totalItems, totalPages }`.
- **Money (PAY-04):** whole numbers in the currency's minor unit (`…MinorUnits`). Prices, bookings, payments and refunds use **EGP** (piastres). Itinerary budgets may use any supported currency; JPY has no minor unit.
- **Dates and times (GEN-06):** times are stored in UTC and shown in each airport's or hotel's local time with its time zone. Hotel and itinerary dates are `YYYY-MM-DD` in the local calendar; a stay includes check-in and excludes check-out.
- **Booking lifecycle (GEN-11):** Pending Payment (10-minute hold) → Confirmed → Completed. A hold that runs out becomes Expired; a cancellation becomes Cancelled. A booking is confirmed only after Stripe reports the payment succeeded.
- **Confirmation bodies (GEN-03).** Destructive actions require an explicit body, and anything else returns 400:

| Body                                                             | Endpoints                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `{ "confirm": true }`                                            | `POST /flight-bookings/:id/cancel`, `POST /hotel-bookings/:id/cancel`, `POST /flights/:id/cancel`, `PATCH /admin/providers/:type/:id/deactivate\|reactivate`, `DELETE /hotels/:id/rooms/:roomId`, `DELETE /hotels/:id/photos/:photoId`, `DELETE /airlines/:id/logo`, `DELETE /reviews/:id`, `DELETE /itineraries/:id`, `DELETE /itineraries/:id/days/:dayId`, `DELETE /activities/:id` (and `/images/:imageId`), `DELETE /budgets/:id`, `DELETE /transport-costs/:id`, `DELETE /posts/:id` (and `/images/:imageId`), `DELETE /comments/:id`, `PATCH /admin/content/:type/:id/hide`, `DELETE /admin/content/:type/:id` |
| `{ "currentPassword": "…", "confirm": true }`                    | `DELETE /users/me` (deactivate account)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `{ "accept": true }`                                             | `POST /bookings/:type/:id/accept-policies`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `{ "action": "dismiss" \| "hide" \| "delete", "confirm": true }` | `PATCH /admin/reports/:id` (also `POST /admin/reports/:id/resolve`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

- **Images (GEN-08):** `multipart/form-data` with field `image`. JPG or PNG only, checked by content; up to 5 MB, and up to 5 per post, activity or hotel (1 airline logo).

## Testing

**Frontend**, from `frontend/`:

```bash
npm run typecheck
npm run build
```

Browser checks for every page and role, with observed results, are in the phase test notes (see [Further documentation](#further-documentation)); [phase 24](docs/testing/phase24-integration-verification.md) covers phone, tablet and desktop layouts, keyboard use and privacy.

**Backend**, from `backend/`:

```bash
npm run build
npm run lint
npx prettier --check src test
npm test -- --runInBand            # unit tests
```

End-to-end tests send real HTTP requests to the app and create and delete records, so they run only against a **local disposable** MongoDB replica set, never Atlas. They use a fake Stripe and fixed exchange rates, so they need no network:

```bash
docker run -d --rm --name tps-e2e-mongo -p 127.0.0.1:27018:27018 mongo:8.0 mongod --replSet tps-test --bind_ip_all --port 27018
docker exec tps-e2e-mongo mongosh --port 27018 --eval 'rs.initiate({_id:"tps-test",members:[{_id:0,host:"localhost:27018"}]})'
MONGODB_TEST_URI='mongodb://127.0.0.1:27018/travel_planning_system_test?replicaSet=tps-test&directConnection=true' npm run test:e2e -- --runInBand
docker stop tps-e2e-mongo
```

The tests cover invalid input, 401, 403 by role and provider, ownership (404), concurrency (simultaneous holds never oversell; a room is never double-booked), payments, refunds and moderation. `docs/testing/phase13-api-boundaries.csv` lists the endpoint boundary checks.

## Security

- **Secrets:** `.env` is ignored by Git and has never been committed. The full Git history was scanned for keys and connection strings before this release.
- **Passwords:** stored only as salted scrypt hashes. Accounts lock for 15 minutes after 5 failed logins.
- **Sessions:** tokens live only in HttpOnly, Secure, SameSite cookies (Secure is left out only for plain HTTP on localhost, so Safari can sign in during local development). A session ends after 30 minutes without activity, and logout revokes it.
- **Validation:** every rule is enforced on the server (GEN-13). Unknown fields are rejected.
- **Payments:** card details never reach the backend. Only the Stripe PaymentIntent id, amount, currency and status are stored. Webhooks are signature-checked.
- **Uploads:** checked by file content, size-limited, and served with `X-Content-Type-Options: nosniff`.
- **Caching:** answers to signed-in requests, auth calls and changes carry `Cache-Control: private, no-store`, so browsers and shared caches never keep private data. Private pages are marked `noindex`.
- **Frontend secrets:** only the Stripe publishable key reaches the browser; `BACKEND_URL` is server-only.

## Team workflow

- **Branches:** `feature/<REQ-ID>-<description>` from `develop`, then a pull request into `develop`. `develop` is merged into `main` at each milestone.
- **Commits:** Conventional Commits with requirement IDs, for example `feat(flights): implement search (FLT-11)`.
- **AI log:** material AI assistance is recorded in [`AI_PROMPTS.txt`](AI_PROMPTS.txt).

## Further documentation

- [Database design](docs/requirements/database-design.md) and the data-model notes in `docs/requirements/`.
- [Bonus features](docs/requirements/bonus-features.md).
- [Frontend README](frontend/README.md): rendering plan, authentication flow and what each page does.
- [Requirement matrix](docs/testing/phase24-requirements-matrix.md): every requirement ID with its role, pages, automated tests and browser evidence.
- Browser test notes for Milestone 2: phases [15](docs/testing/phase15-auth-verification.md), [16](docs/testing/phase16-flight-search-verification.md), [17](docs/testing/phase17-flight-review-verification.md), [18](docs/testing/phase18-checkout-verification.md), [19](docs/testing/phase19-hotel-verification.md), [20](docs/testing/phase20-itinerary-verification.md), [21](docs/testing/phase21-community-verification.md), [22](docs/testing/phase22-moderator-verification.md), [23](docs/testing/phase23-admin-verification.md), [24](docs/testing/phase24-integration-verification.md) and [25](docs/testing/phase25-bonus-verification.md).
- Milestone 1 per-phase notes with the rules and contracts each phase follows: phases [5](docs/requirements/phase5-progress.md), [6](docs/requirements/phase6-progress.md), [7](docs/requirements/phase7-progress.md), [8](docs/requirements/phase8-progress.md), [9](docs/requirements/phase9-progress.md), [10](docs/requirements/phase10-progress.md), [11](docs/requirements/phase11-progress.md), [12](docs/requirements/phase12-progress.md) and [13](docs/requirements/phase13-progress.md).
