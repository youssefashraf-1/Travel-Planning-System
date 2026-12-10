# Phase 19 hotel search, reservations and reviews verification

Tested on 9 December 2026 against local NestJS and a disposable local MongoDB replica set seeded with `seed:reference` and `seed:demo` (never the shared Atlas database). Payments used the team's Stripe **GIU sandbox** in test mode. Two verified test travelers were used; no real people or cards.

| Requirement | Check | Observed result |
|---|---|---|
| HTL-11 | Search | Cairo, 20–23 Dec, 3 guests, 2 rooms: Nile View Hotel with 3 free rooms, from EGP 1,800 per night (EGP 5,400 for the stay). Destinations come from the new official `/api/countries` and `/api/cities`; a country searches all its cities. |
| HTL-11 | Date checks | A past check-in showed "Check-in cannot be in the past." A check-out equal to check-in showed "Check-out must be after check-in." |
| HTL-12 | Filters and sort | Minimum rating 4 in the UAE returned 0 hotels because none was rated (unrated hotels excluded). After a 5-star review, Egypt with minimum rating 5 returned Nile View. Price filters and price/rating sorting are passed to NestJS. |
| HTL-13, HTL-14 | Hotel details | Address, star class, amenities, description, check-in 14:00 and check-out 12:00 in hotel time, cancellation tiers (14+ days 100%, 2+ days 50%), rating and reviews. Photos appear when the hotel has them. |
| HTL-15 | Rooms | Rooms 101 (Single, 1 bed, sleeps 1, EGP 1,800/night, EGP 5,400 stay), 204 (Double) and 305 (Family, sleeps 4, EGP 12,600 stay). |
| HTL-16, HTL-17 | Room and guest selection | Two rooms selected with adults and children (child ages). Two adults in room 101 showed "Room 101 sleeps at most 1." Per-room prices and the total updated. |
| HTL-18 | All-or-nothing hold | A second traveler held room 204 first. Holding 101 + 204 failed with "Not free for the whole stay: room 204"; the database showed neither room held, and the list refreshed without 204. Holding 101 + 305 created one reservation with both rooms and a 10-minute timer. |
| PAY-01, PAY-02 | Checkout reuse | The Phase 18 checkout showed the hotel policies, recorded acceptance, and took card 4242… for EGP 18,000 (5,400 + 12,600). Confirmed under one reference (9LAL5L) with the confirmation notification. |
| HTL-20 | My hotel reservations | Upcoming, Past and Cancelled tabs with a Flights/Hotels switch; completed stays link to the review. |
| HTL-21 | Cancellation | 11 days before check-in the preview showed 50% (EGP 9,000). After confirmation both rooms were released (101 and 305 free again) and a EGP 9,000 refund was recorded as Pending for Stripe. |
| HTL-23 | Review eligibility | Reviewing an upcoming confirmed stay returned 409. A completed stay (disposable test dates moved into the past) showed the review form. |
| HTL-23, HTL-24 | Review life cycle | Posted 4 stars with text; edited to 5 stars; the hotel showed 5.0 / 5 from 1 rating. Deleting (with confirmation) removed it and the hotel returned to "Not rated yet". |
| GEN-05 | Phone width | Results and hotel pages fit 375 px without horizontal scrolling; the room table shows labelled values. |

Checks: frontend `typecheck` and `build` pass; backend unit tests (238) and all 24 e2e suites (322 tests) pass.

**Backend additions:** public `GET /api/countries`, `/api/cities?countryCode=`, `/api/currencies` and `/api/attractions?cityId=` for official reference records (GEN-07); reservation details include `myReview` so the author can edit or delete their review. **Fixed while testing:** deleting a review must send `{ "confirm": true }`.
