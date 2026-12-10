# Phase 24 integration, responsive design and testing

Tested on 10 December 2026 against local NestJS and a disposable local MongoDB replica set (never the shared Atlas database). The per-requirement table is in [phase24-requirements-matrix.md](phase24-requirements-matrix.md).

## Automated checks

| Check | Result |
|---|---|
| Backend lint (`npm run lint`) | Pass (one older warning in a test file) |
| Backend unit tests (`npm test`) | 42 suites, 238 tests pass |
| Backend API tests (`npm run test:e2e`, disposable database) | 24 suites, 323 tests pass (one new test for cache headers) |
| Frontend `typecheck` and production `build` | Pass |

## Requirement coverage

The matrix lists the 100 mandatory and 10 optional requirement IDs that the code, tests and notes refer to. Each row gives the role, the expected behaviour, the pages, the automated tests and the browser evidence. The workbook counts 104 mandatory rows, so **four IDs are never named in the code**: compare the matrix with the workbook to find them.

Two rows had no evidence before this phase and were checked now:

| Requirement | Check | Observed result |
|---|---|---|
| GEN-03 | Confirmation before destructive actions | Every delete, cancel, suspend and deactivate opens a dialog. The backend refuses a provider deactivation without `confirm: true` (400 "confirm must be equal to true"). Keyboard focus now starts on **Cancel**, so pressing Enter twice no longer confirms. |
| HTL-07 | Room status (active/inactive) | Covered in the Phase 22 notes under HTL-04 to HTL-06: room 410 was made inactive and then active again. |

## Responsive layout

Every page was opened at phone (375 px), tablet (768 px) and desktop width. The pages checked were:

- **Public:** home, flights, hotel search and details, explore, community.
- **Traveler:** post editor, trips and the trip editor, bookings, booking details, notifications, account.
- **Admin:** all admin tabs.
- **Moderators:** all airline and hotel dashboard tabs, and flight details.

The script flagged any element wider than the screen.

**Fixed:**
- The admin bookings table spilled off phones (long emails). Table cells now wrap.
- The airline dashboard and flight forms were wider than the screen on phones (long airport names in dropdowns). Form columns now shrink.
- The header showed **Sign in / Register** to signed-in users. It now shows **Notifications** (with the unread count), **Admin** for administrators, and **My account**.

The hotel room calendar scrolls sideways inside its own box by design.

## Keyboard and accessibility

| Check | Result |
|---|---|
| Visible focus | Tabbing reaches the header links, tabs, filters and row actions; each shows a 3 px outline. |
| Dialogs | Enter opens a confirmation, focus moves to Cancel, and Escape or Enter on Cancel closes it with nothing changed. |
| Labels | Form fields are wrapped in their labels; tables use column headers, and on phones each cell shows its label. |

## Privacy, authorization and caching

| Check | Result |
|---|---|
| Guest direct access | `/api/admin/accounts`, `/api/notifications`, `/api/hotel-bookings`, `/api/flight-bookings` → 401. |
| Role checks | A traveler calling `/api/admin/accounts` → 403; a traveler opening `/admin` is sent to the traveler home. |
| Ownership | Traveler 2 opening traveler 1's reservation → 404. |
| Password storage | Passwords are stored as salted `scrypt$…` hashes; no plain text. |
| Cached private data | **Fixed:** the Next.js header rule never reached proxied API answers. NestJS now sends `Cache-Control: private, no-store` (and `Vary: Cookie`) on every answer to a signed-in request, every auth call and every change. Public reads by guests are unchanged. An API test covers both cases. |
| Search engines | Hidden or private content pages, `/admin` and `/notifications` are marked `noindex`. Public pages have titles, for example "Nile View Hotel · Atlas" and now "Flights · Atlas". |

## Content visibility and search

| Check | Result |
|---|---|
| Hidden post | After the Phase 23 hide: direct link 404 for guests and other travelers, the post left the community feed ("No posts yet.") and the `koshari` tag list returned 0 items; its author can still open it. |
| Deactivated hotel | Left Cairo search while inactive and came back after reactivation (Phase 23). |

## Pagination

Notifications for traveler 1: 13 items → page 1 has 10, page 2 has 3 (`totalPages: 2`). The admin lists, reports, bookings, reservations and community lists use the same ten-per-page pager.

## Uploads

JPG and PNG only, 5 MB per image, five images per post, activity and hotel, and one airline logo. These are checked twice:

- **In the browser** before uploading: post editor, activity card and moderator uploads.
- **By the backend:** `blog-posts.e2e-spec.ts` (concurrent uploads never exceed the limit), `itineraries.e2e-spec.ts` (five images per activity), and `notifications-media.e2e-spec.ts` (logo replacement and a five-photo cap per hotel).

Display after reload was checked in Phases 21 and 22.

## Reference data, time zones and booking states

These are covered by API tests and earlier browser notes:

- **Official records and time zones:**
  - Official airports, cities, countries, currencies and attractions: reference-data API tests.
  - Airport-local times and overnight arrivals: flight search tests, plus the Phase 22 notes (CAI 09:00 → DXB 14:30 local).
- **Booking states:**
  - Pending Payment → Confirmed / Expired, and Confirmed → Completed / Cancelled with inventory release and refunds: flight-booking, hotel-booking and payment API tests.
  - The same journeys in the browser: Phase 18 and 19 notes.

## Still to do by the team (manual pauses)

- **Setup rehearsal:** a teammate starts from a clean checkout using the README, completes a booking, inspects a refund and shows one staff workflow.
- **Explanation rehearsal:** be ready to explain the design choices, page rendering, cookies, seat holds and payment verification.
- **Workbook check:** find the four mandatory IDs the code never names.
- **Open question:** whether suspending an author should hide their posts.
